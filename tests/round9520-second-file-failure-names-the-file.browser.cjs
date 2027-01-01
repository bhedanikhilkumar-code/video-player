// Round 9520 (w2): the parallel card's second file failing to load left the old one on the card unnamed.
//
// Choose a second subtitle file, then choose one with no readable cues: the card keeps the previous second file's name
// and its pairings, and the note above them says "No readable subtitle lines found." - true of the file just chosen,
// false of everything on the card, and it names neither. This is the transcript reader's defect (round 9518) one card
// over, and it now says the same thing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const bad = path.join(os.tmpdir(), 'round9520-not-a-cue.vtt');
  fs.writeFileSync(bad, 'WEBVTT\n\nthis is not a cue line\n', 'utf8');
  const read = () => p.evaluate(() => ({
    name: document.getElementById('paFileName262').textContent,
    msg: (document.getElementById('paMsg262').textContent || '').replace(/\s+/g, ' ').trim(),
    rows: document.getElementById('paRows262').textContent.trim().length,
  }));
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('parallel262'); if (c) c.open = true; });
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(700);

    // Nothing chosen yet: the sentence has no previous file to name.
    await p.locator('#paFile262').setInputFiles(bad);
    await p.waitForTimeout(800);
    const fresh = await read();
    const wantedFresh = await p.evaluate((f) => window.T('No readable subtitle lines found in {f}. No file is open.').replace('{f}', f), path.basename(bad));
    assert.equal(fresh.msg, wantedFresh, lang + ': with no second file open the note says so (' + fresh.msg + ')');

    // The case this round is about.
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9508-inside.vtt'));
    await p.waitForTimeout(900);
    const good = await read();
    assert.ok(good.rows > 0, lang + ': the good second file pairs with the transcript');
    await p.locator('#paFile262').setInputFiles(bad);
    await p.waitForTimeout(900);
    const kept = await read();
    assert.equal(kept.name, 'round9508-inside.vtt', lang + ': the old second file is still named on the card');
    assert.ok(kept.msg.indexOf(path.basename(bad)) >= 0, lang + ': the note names the file that failed (' + kept.msg + ')');
    assert.ok(kept.msg.indexOf('round9508-inside.vtt') >= 0, lang + ': and the one still open (' + kept.msg + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS a second subtitle file that cannot be read says which file and what is still open');
}).catch((e) => { console.error(e); process.exitCode = 1; });
