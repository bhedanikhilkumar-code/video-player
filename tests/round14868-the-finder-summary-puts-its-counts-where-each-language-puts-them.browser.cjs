// Round 14868 (w5): the finder summary put its counts in English order.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const run = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: Array.from({ length: 51 }, (_, i) => ({ id: ('F' + i + 'yyyyyyyyyy').slice(0, 11), title: i === 7 ? 'Needle one' : 'Fav ' + i })), later: [], hist: [], pls: [] }));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.fill('#libSearch', 'Needle');
    await p.waitForTimeout(700);
    return p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  };
  const en = await run('en');
  assert.equal(en.split(' · ')[0], 'Showing 1 of 51', 'English says Showing 1 of 51 (' + JSON.stringify(en) + ')');
  const hi = await run('hi');
  assert.ok(hi.startsWith('51 में से 1 दिख रहे हैं'), 'Hindi puts the total first: 51 में से 1 दिख रहे हैं (' + JSON.stringify(hi) + ')');
  assert.ok(!/^दिख रहे/.test(hi), 'and does not lead with the verb (' + JSON.stringify(hi) + ')');
  const gu = await run('gu');
  assert.ok(gu.startsWith('51 માંથી 1 દેખાય છે'), 'Gujarati too: 51 માંથી 1 દેખાય છે (' + JSON.stringify(gu) + ')');
  assert.ok(!/^દેખાય છે/.test(gu), 'and does not lead with the verb (' + JSON.stringify(gu) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the finder summary puts its counts where each language puts them');
});
