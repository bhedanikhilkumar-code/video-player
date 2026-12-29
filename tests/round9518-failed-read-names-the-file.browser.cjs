// Round 9518 (w2): a file that failed to parse left the old file on the card with a note that read like a description of it.
//
// Load a subtitle file with two lines, then choose one that has no readable cues: the card keeps the old file's name, its
// "2 lines · page 1 of 1" and both of its lines, and the note above them says "No readable subtitle lines found." That is
// true of the file just chosen and false of everything on the card, and it names neither.
//
// The note now names the file that failed and says what is still open.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const bad = path.join(os.tmpdir(), 'round9518-not-a-cue.vtt');
  fs.writeFileSync(bad, 'WEBVTT\n\nthis is not a cue line\n', 'utf8');
  const read = () => p.evaluate(() => ({
    name: document.getElementById('trName261').textContent,
    notice: (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim(),
    status: document.getElementById('trStatus261').textContent,
    rows: [].map.call(document.querySelectorAll('#trLines261 .chip'), (b) => b.textContent.trim()).slice(0, 2),
  }));
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('transcriptCard261'); if (c) c.open = true; });

    // Nothing open yet: the sentence has no previous file to name.
    await p.locator('#trFile261').setInputFiles(bad);
    await p.waitForTimeout(800);
    const fresh = await read();
    const wantedFresh = await p.evaluate((f) => window.T('No readable subtitle lines found in {f}. No file is open.').replace('{f}', f), path.basename(bad));
    assert.equal(fresh.notice, wantedFresh, lang + ': with nothing open the note says so (' + fresh.notice + ')');

    // The case this round is about: a good file open, then one that cannot be read.
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(900);
    await p.locator('#trFile261').setInputFiles(bad);
    await p.waitForTimeout(900);
    const kept = await read();
    assert.ok(kept.rows.length === 2 && /^2 /.test(kept.status), lang + ': the old file is still on the card (' + kept.status + ')');
    assert.ok(kept.notice.indexOf(path.basename(bad)) >= 0, lang + ': the note names the file that failed (' + kept.notice + ')');
    assert.ok(kept.notice.indexOf('round9508-late.vtt') >= 0, lang + ': and names the file still open (' + kept.notice + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS a file that cannot be read says which file failed and what is still open');
}).catch((e) => { console.error(e); process.exitCode = 1; });
