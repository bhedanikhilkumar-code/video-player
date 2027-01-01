// Round 9513 (w2): "Apply offset" was offered with nothing to apply it to.
//
// Parallel transcripts says "Open both subtitle files to compare." until a second file is loaded, and its Apply offset
// button stayed enabled the whole time. Pressing it ran the handler, stored the number and repainted - the line did not
// change, no row appeared and nothing was said - so the one control that looked ready was the one that did nothing.
// A control now waits for the file it acts on, the same way the cards around it do.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const state = () => p.evaluate(() => ({
    apply: document.getElementById('paApply262').disabled,
    msg: (document.getElementById('paMsg262').textContent || '').replace(/\s+/g, ' ').trim(),
    rows: document.getElementById('paRows262').textContent.trim().length,
  }));
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('parallel262'); if (c && !c.open) c.open = true; });
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(900);

    // The disagreement: a ready-looking button while the card asks for the second file.
    const one = await state();
    assert.ok(one.apply, lang + ': Apply offset waits for a second file (the card says "' + one.msg + '")');
    assert.ok(one.msg.indexOf(await p.evaluate(() => window.T('Open both subtitle files to compare.'))) >= 0, lang + ': and the card still asks for both files');

    // With the second file open it comes alive and applying does something visible.
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9508-inside.vtt'));
    await p.waitForTimeout(900);
    const two = await state();
    assert.equal(two.apply, false, lang + ': the button is usable once the second file is open');
    assert.ok(two.rows > 0, lang + ': and the pairs are on the card');
  }
  assert.deepEqual(errors, []);
  console.log('PASS Apply offset waits for the second file it offsets');
}).catch((e) => { console.error(e); process.exitCode = 1; });
