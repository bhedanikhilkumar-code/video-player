// Round 9519 (w2): the shortcut cards named the old step until they were closed and reopened.
//
// The two cards build their labels when they paint, and nothing repainted them when the seek step changed. With
// Customize shortcuts open, pressing 30 in the double-tap chips stored thirty and left "Back 10 seconds" on the card -
// the label went wrong the moment a person used the setting it describes.
//
// The chip now tells anything listening that the step changed, and both cards listen.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const names = () => p.evaluate(() => [].map.call(document.querySelectorAll('#keymapCard .km-name'), (n) => n.textContent.trim()).slice(0, 3));
  for (const [lang, back30] of [['en', 'Back 30 seconds'], ['hi', '30 सेकंड पीछे']]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; s.seekStep = 10; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const el = [].filter.call(document.querySelectorAll('a.feat'), (b) => (b.textContent || '').trim() === 'Help')[0]; if (el) el.click(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const c = document.getElementById('keymapCard'); c.open = true; c.dispatchEvent(new Event('toggle')); });
    await p.waitForTimeout(300);
    const before = await names();
    assert.ok(before[1] !== back30, lang + ': the card starts on the step it was opened with (' + before[1] + ')');

    // The disagreement: the card stays open while the setting changes.
    await p.evaluate(() => { const c = [].filter.call(document.querySelectorAll('#dtSeekChips [data-v]'), (x) => x.getAttribute('data-v') === '30')[0]; c.click(); });
    await p.waitForTimeout(600);
    const after = await names();
    const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').seekStep);
    assert.equal(stored, 30, lang + ': the setting really changed');
    assert.equal(after[1], back30, lang + ': and the open card follows it without being reopened (' + after[1] + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the shortcut cards follow a step change while they are open');
}).catch((e) => { console.error(e); process.exitCode = 1; });
