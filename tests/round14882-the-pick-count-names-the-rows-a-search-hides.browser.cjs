// Round 14882 (w5): the pick count says how many picked rows a search is hiding.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const mk = (i) => ({ id: ('F' + i + 'ffffffffff').slice(0, 11), title: 'Fav ' + i });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [0, 1, 2, 3, 4].map(mk), later: [], hist: [], pls: [] }));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };
  const clk = (id) => p.evaluate((id) => { const e = document.getElementById(id); if (e) e.click(); }, id);
  const count = () => p.evaluate(() => (document.getElementById('favPickCount328') || {}).textContent.trim());
  await seed('en');
  await clk('favPickBtn328'); await p.waitForTimeout(500);
  await clk('favPickAll328'); await p.waitForTimeout(600);
  const plain = await count();
  assert.equal(plain, '5 picked', 'with no search the count is the plain one (' + JSON.stringify(plain) + ')');
  await p.fill('#libSearch', 'Fav 1'); await p.waitForTimeout(800);
  const hidden = await count();
  assert.ok(/^5 picked \(\d+ hidden by search\)$/.test(hidden), 'a search that hides picked rows names them (' + JSON.stringify(hidden) + ')');
  assert.equal(hidden.match(/\((\d+) hidden/)[1], '4', 'and the number is the picked rows it hides (' + JSON.stringify(hidden) + ')');
  await p.fill('#libSearch', 'Fav'); await p.waitForTimeout(800);
  const allVisible = await count();
  assert.equal(allVisible, '5 picked', 'a search that hides none keeps the plain count (' + JSON.stringify(allVisible) + ')');
  await seed('hi');
  await clk('favPickBtn328'); await p.waitForTimeout(500);
  await clk('favPickAll328'); await p.waitForTimeout(600);
  await p.fill('#libSearch', 'Fav 1'); await p.waitForTimeout(800);
  const hi = await count();
  assert.ok(/^5 चुने \(\d+ खोज में छिपे\)$/.test(hi), 'Hindi names them too (' + JSON.stringify(hi) + ')');
  await seed('gu');
  await clk('favPickBtn328'); await p.waitForTimeout(500);
  await clk('favPickAll328'); await p.waitForTimeout(600);
  await p.fill('#libSearch', 'Fav 1'); await p.waitForTimeout(800);
  const gu = await count();
  assert.ok(/^5 પસંદ \(\d+ શોધમાં છુપાયેલા\)$/.test(gu), 'Gujarati names them too (' + JSON.stringify(gu) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the pick count names the rows a search is hiding');
});
