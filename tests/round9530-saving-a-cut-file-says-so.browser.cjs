// Round 9530 (w2): saving a subtitle file that was cut on load has to say so.
//
// The reader keeps the first 2000 lines of a longer file and says so above the list. The workbench below edits those
// lines and "Save edited VTT" wrote them out under the name edited-subtitles.vtt - with no word at the point of saving.
// Measured before this: a 17500-cue file (1.9 MB, under the 2 MB limit) loaded as 2000 cues, and the save produced a
// 2000-cue file, so a person who opened a long file, fixed one line and saved got 12% of their subtitles back, named
// as though it were all of them. The notice above the list was still on screen, which is why this is a missing word at
// the save rather than a silent loss.
//
// The save now says what it wrote: the file name every time, and the cut on top of it when the reader had cut the file.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// The long file is built here rather than committed: it is 1.9 MB of synthetic cues, and a fixture that size in the
// repository costs more than the few lines that make it.
const BIG = path.join(os.tmpdir(), 'round9530-big.vtt');
if (!fs.existsSync(BIG) || fs.statSync(BIG).size < 1800000) {
  const out = ['WEBVTT', ''];
  for (let t = 0, n = 0; out.join('\n').length < 1900000; t += 2, n++) {
    const a = [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60].map((x) => String(x).padStart(2, '0')).join(':');
    const b = [Math.floor((t + 2) / 3600), Math.floor(((t + 2) % 3600) / 60), (t + 2) % 60].map((x) => String(x).padStart(2, '0')).join(':');
    out.push(a + '.000 --> ' + b + '.000', 'Line number ' + (n + 1) + ' of the long subtitle file, with a few words to make it real.', '');
  }
  fs.writeFileSync(BIG, out.join('\n'));
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const openCards = () => p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('transcriptCard261'); if (c) c.open = true;
    const e = document.getElementById('subtitleEdit262'); if (e) e.open = true;
  });
  await openCards();
  await p.waitForTimeout(700);

  const msg = () => p.evaluate(() => ((document.getElementById('edMsg262') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const save = async () => {
    let name = null;
    const onDl = (d) => { name = d.suggestedFilename(); };
    p.on('download', onDl);
    await p.evaluate(() => { const b = document.getElementById('edExport262'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    p.off('download', onDl);
    return name;
  };

  // A short file: the save names the file and says nothing about a cut.
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'cues9527.vtt'));
  await p.waitForTimeout(1200);
  const smallDl = await save();
  assert.equal(smallDl, 'edited-subtitles.vtt', 'a short file still saves under its own name');
  const smallMsg = await msg();
  assert.ok(/edited-subtitles\.vtt/.test(smallMsg), 'the save names the file it wrote ("' + smallMsg + '")');
  assert.ok(!/2000/.test(smallMsg), 'and says nothing about a cut when the file was whole ("' + smallMsg + '")');

  // A file longer than the reader keeps: the save says the rest was not loaded.
  await p.locator('#trFile261').setInputFiles(BIG);
  await p.waitForTimeout(2500);
  const bigDl = await save();
  assert.equal(bigDl, 'edited-subtitles.vtt', 'the long file saves too');
  const bigMsg = await msg();
  assert.ok(/edited-subtitles\.vtt/.test(bigMsg), 'the save names the file ("' + bigMsg + '")');
  assert.ok(/2000/.test(bigMsg), 'and says the file it wrote holds only the lines that were loaded ("' + bigMsg + '")');

  // And the words are the page's language, not English on a Hindi page.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await openCards();
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(BIG);
  await p.waitForTimeout(2500);
  await save();
  const hiMsg = await msg();
  assert.ok(/[\u0900-\u097F]/.test(hiMsg), 'on a Hindi page the save speaks Hindi ("' + hiMsg + '")');

  assert.deepEqual(errors, []);
  console.log('PASS the save names the file it wrote, and says when the file was cut on load');
}).catch((e) => { console.error(e); process.exitCode = 1; });
