// Round 9523 (w2): the dual subtitles card said the previous captions were unchanged without naming either file.
//
// Its four failures already said "The previous captions are unchanged." - the right idea, and the only card in the family
// that had it - but none of them named the file that failed or the one still on screen, and the too-big case did not even
// say that much. It also tracks the companion file's name already, so the same helper answers it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const big = path.join(os.tmpdir(), 'round9523-big.vtt');
  const lines = ['WEBVTT', ''];
  for (let i = 0; i < 60000; i++) lines.push('00:00:' + String(i % 60).padStart(2, '0') + '.000 --> 00:00:' + String(i % 60).padStart(2, '0') + '.500', 'line ' + i, '');
  fs.writeFileSync(big, lines.join('\n'), 'utf8');
  const bad = path.join(os.tmpdir(), 'round9523-bad.vtt');
  fs.writeFileSync(bad, 'WEBVTT\n\nthis is not a cue line\n', 'utf8');

  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9192-dark-frame.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2, null, { timeout: 30000 });
    await p.evaluate(() => { const c = document.getElementById('dualSub499'); if (c) c.open = true; });
    const msg = () => p.evaluate(() => (document.getElementById('dualStatus499').textContent || '').replace(/\s+/g, ' ').trim());

    // A companion installed, then a file that is too big.
    await p.locator('#dualFile499').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(900);
    await p.locator('#dualFile499').setInputFiles(big);
    await p.waitForTimeout(900);
    const tooBig = await msg();
    assert.ok(tooBig.indexOf(path.basename(big)) >= 0, lang + ': the note names the file that failed (' + tooBig + ')');
    assert.ok(tooBig.indexOf('round9508-late.vtt') >= 0, lang + ': and the companion still open (' + tooBig + ')');

    // And a file with no readable captions.
    await p.locator('#dualFile499').setInputFiles(bad);
    await p.waitForTimeout(900);
    const empty = await msg();
    assert.ok(empty.indexOf(path.basename(bad)) >= 0 && empty.indexOf('round9508-late.vtt') >= 0, lang + ': the same for a file with no captions (' + empty + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the dual subtitles card names the file that failed and the one still open');
}).catch((e) => { console.error(e); process.exitCode = 1; });
