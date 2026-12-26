// Round 6112 fix (w2): the shared aria-label helper copied a chip's visible words into its label, but
// its leading strip kept Unicode marks - so an emoji that carries a variation selector (the ✂ and ⬆
// chips) left that invisible selector behind and eight accessible names began with a character no
// screen reader should be handed. A mark can never start a word, so the strip takes it too.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(800);
  const bad = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('[aria-label]').forEach((el) => {
      const al = el.getAttribute('aria-label') || '';
      if (/^[\p{M}]/u.test(al)) out.push((el.id || el.tagName.toLowerCase()) + ' :: ' + JSON.stringify(al.slice(0, 40)));
    });
    return out;
  });
  assert.deepEqual(bad, [], 'no accessible name starts with an invisible mark: ' + bad.join(' | '));
  const keep = await p.evaluate(() => (document.getElementById('qKeepBtn') || {}).getAttribute ? document.getElementById('qKeepBtn').getAttribute('aria-label') : '');
  assert.match(keep, /^Keep next 10/, 'the Keep chip reads from its first letter: ' + JSON.stringify(keep));
  console.log('PASS no chip name starts with an invisible mark');
});
