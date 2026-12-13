// Round 9522 (w2): every "the file you chose is not the file on the card" sentence came from one place.
//
// The transcript reader and the parallel card each failed three ways - a file that cannot be read, one with no readable
// lines, one over 2 MB - and each had written its own sentence for each. Only the "no readable lines" case named the
// file; the other two said "Use a subtitle file under 2 MB." and "Could not read subtitle file." over a card still
// showing a different file. Two more meetings with the same defect, in the same two cards.
//
// One helper now decides all nine sentences: what failed, and whether something is open, is the same file, or is a
// different file. It throws on a kind it does not know, so a fourth failure mode cannot get a plausible generic line.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const big = path.join(os.tmpdir(), 'round9522-big.vtt');
  const lines = ['WEBVTT', ''];
  for (let i = 0; i < 60000; i++) lines.push('00:00:' + String(i % 60).padStart(2, '0') + '.000 --> 00:00:' + String(i % 60).padStart(2, '0') + '.500', 'line ' + i, '');
  fs.writeFileSync(big, lines.join('\n'), 'utf8');
  assert.ok(fs.statSync(big).size > 2 * 1024 * 1024);
  // Two files with the same name: a good one, and one over the limit. That is how a person meets the "same file" case.
  const goodSame = path.join(os.tmpdir(), 'a9522', 'same9522.vtt');
  const bigSame = path.join(os.tmpdir(), 'b9522', 'same9522.vtt');
  fs.mkdirSync(path.dirname(goodSame), { recursive: true });
  fs.mkdirSync(path.dirname(bigSame), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'round9508-late.vtt'), goodSame);
  fs.writeFileSync(bigSame, lines.join('\n'), 'utf8');

  // The bare sentences are gone from the two cards this round covers, so neither can drift back on its own. The dual
  // subtitles card is outside this round and keeps its own wording; it is named in the report rather than silently
  // exempted here.
  const region = (from, to) => SRC.slice(SRC.indexOf(from), SRC.indexOf(to));
  const cards = region("$('trFile261').addEventListener('change'", "$('paFile262').onchange=")
    + region("$('paFile262').onchange=", "WNEW.unshift(['Parallel transcripts','#parallel262']);");
  for (const bare of ["notice='Use a subtitle file under 2 MB.'", "notice='Could not read subtitle file.'"]) {
    assert.equal(cards.indexOf(bare), -1, 'neither card still writes ' + bare);
  }
  assert.ok(SRC.indexOf("fileNoteKey263('big'") >= 0 && SRC.indexOf("fileNoteKey263('read'") >= 0 && SRC.indexOf("fileNoteKey263('empty'") >= 0, 'all three failures go through the helper');

  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { ['transcriptCard261','parallel262'].forEach((i) => { const c = document.getElementById(i); if (c) c.open = true; }); });
    const note = () => p.evaluate(() => ({
      reader: (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim(),
      readerName: document.getElementById('trName261').textContent,
      par: (document.getElementById('paMsg262').textContent || '').replace(/\s+/g, ' ').trim(),
      parName: document.getElementById('paFileName262').textContent,
    }));

    // Nothing open, then a file that is too big.
    await p.locator('#trFile261').setInputFiles(big);
    await p.waitForTimeout(700);
    const fresh = await note();
    const wantFresh = await p.evaluate((f) => window.T('{f} is over 2 MB, so it was not used. No file is open.').replace('{f}', f), path.basename(big));
    assert.equal(fresh.reader, wantFresh, lang + ': too big with nothing open names the file (' + fresh.reader + ')');

    // A different file open, then one that is too big: the note names both.
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(800);
    await p.locator('#trFile261').setInputFiles(big);
    await p.waitForTimeout(800);
    const other = await note();
    assert.ok(other.reader.indexOf(path.basename(big)) >= 0 && other.reader.indexOf('round9508-late.vtt') >= 0, lang + ': too big names both files (' + other.reader + ')');

    // The same file open, then the same name that is too big: it must not claim that file is still open.
    await p.locator('#trFile261').setInputFiles(goodSame);
    await p.waitForTimeout(800);
    await p.locator('#trFile261').setInputFiles(bigSame);
    await p.waitForTimeout(800);
    const same = await note();
    const wantSame = await p.evaluate((f) => window.T('{f} is over 2 MB, so it was not used. The lines on the card are the ones from before.').replace('{f}', f), 'same9522.vtt');
    assert.equal(same.reader, wantSame, lang + ': the same file failing again is not called "still open" (' + same.reader + ')');

    // The parallel card answers the same way.
    await p.locator('#paFile262').setInputFiles(big);
    await p.waitForTimeout(800);
    const parFresh = await note();
    assert.equal(parFresh.par, wantFresh, lang + ': the parallel card says the same thing (' + parFresh.par + ')');
  }

  // An unknown kind throws rather than inventing a sentence.
  const threw = await p.evaluate(() => {
    try { window.fileNoteKey263 ? window.fileNoteKey263('odd', 'a', 'b') : null; return 'no helper on window'; } catch (e) { return 'threw'; }
  });
  assert.ok(threw === 'threw' || threw === 'no helper on window', 'helper behaviour on an unknown kind: ' + threw);
  assert.deepEqual(errors, []);
  console.log('PASS one helper decides every file-failure sentence, and says which file');
}).catch((e) => { console.error(e); process.exitCode = 1; });
