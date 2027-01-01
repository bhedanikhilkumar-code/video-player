// Round 15170 (w5): the queue's pick count names the rows its Filter box is hiding.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const mk = (t, i) => ({ id: (t + i + 'qqqqqqqqqq').slice(0, 11), title: t + ' clip ' + i });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('Alpha', 1), mk('Alpha', 2), mk('Beta', 1), mk('Beta', 2), mk('Gamma', 1), mk('Gamma', 2)], favs: [], later: [], hist: [], pls: [] }));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };
  const clk = (id) => p.evaluate((id) => { const e = document.getElementById(id); if (e) e.click(); }, id);
  const count = () => p.evaluate(() => (document.getElementById('qPickCount') || {}).textContent.trim());
  const visible = () => p.evaluate(() => Array.from(document.querySelectorAll('#queueList li')).filter((li) => li.style.display !== 'none' && !li.querySelector('.lib-empty')).length);
  await seed('en');
  await clk('qPickBtn'); await p.waitForTimeout(500);
  await clk('qPickAllBtn'); await p.waitForTimeout(600);
  assert.equal(await count(), '6 picked', 'with no filter the count is the plain one');
  await p.fill('#qFilter297', 'Alpha'); await p.waitForTimeout(900);
  assert.equal(await visible(), 2, 'the filter leaves two rows on screen');
  const note = await count();
  assert.ok(/^6 picked \(\d+ hidden by the filter\)$/.test(note), 'the count names the rows the filter hides (' + JSON.stringify(note) + ')');
  assert.equal(note.match(/\((\d+) hidden/)[1], '4', 'and the number is the picked rows it hides (' + JSON.stringify(note) + ')');
  await p.fill('#qFilter297', 'clip'); await p.waitForTimeout(900);
  assert.equal(await count(), '6 picked', 'a filter that hides none keeps the plain count');
  await p.fill('#qFilter297', 'Alpha'); await p.waitForTimeout(900);
  await seed('hi');
  await clk('qPickBtn'); await p.waitForTimeout(500);
  await clk('qPickAllBtn'); await p.waitForTimeout(600);
  await p.fill('#qFilter297', 'Alpha'); await p.waitForTimeout(900);
  const hi = await count();
  assert.ok(/^6 चुने \(\d+ /.test(hi) && /\u091b\u093f\u092a\u0947\)$/.test(hi) && !/[A-Za-z]/.test(hi), 'Hindi names them (' + JSON.stringify(hi) + ')');
  await seed('gu');
  await clk('qPickBtn'); await p.waitForTimeout(500);
  await clk('qPickAllBtn'); await p.waitForTimeout(600);
  await p.fill('#qFilter297', 'Alpha'); await p.waitForTimeout(900);
  const gu = await count();
  assert.ok(/^6 પસંદ \(\d+ /.test(gu) && /\u0a9b\u0ac1\u0aaa\u0abeય\u0ac7\u0ab2\u0abe\)$/.test(gu) && !/[A-Za-z]/.test(gu), 'Gujarati names them (' + JSON.stringify(gu) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the queue pick count names the rows the filter hides');
});
