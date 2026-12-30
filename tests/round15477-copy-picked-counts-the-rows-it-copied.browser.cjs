// Round 15477 (w5): Copy picked counts the rows it put on the clipboard.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async (n, lang) => {
    await p.evaluate(([n, l]) => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const rows = Array.from({ length: n }, (_, i) => ({ id: ('C' + i + 'cccccccccc').slice(0, 11), title: 'C ' + i }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [], pls: [] }));
    }, [n, lang]);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1700);
  };
  const clk = (id) => p.evaluate((id) => { const e = document.getElementById(id); if (e) e.click(); }, id);
  const toast = () => p.evaluate(() => (document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || null);
  const pickN = async (n) => {
    if (n === 'all') { await clk('qPickAllBtn'); await p.waitForTimeout(600); return; }
    const ids = await p.evaluate(() => Array.from(document.querySelectorAll('#queueList li')).filter((li) => li.style.display !== 'none').map((li) => li.getAttribute('data-vid')));
    for (const id of ids.slice(0, n)) {
      await p.evaluate((id) => { const li = document.querySelector('#queueList li[data-vid="' + id + '"]'); const b = li && li.querySelector('.q-pick-box'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }, id);
      await p.waitForTimeout(250);
    }
  };
  await seed(3, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await clk('qPickCopyBtn'); await p.waitForTimeout(700);
  assert.equal(await toast(), 'Pick some videos first.', 'nothing picked says so');
  await seed(3, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pickN(1);
  await clk('qPickCopyBtn'); await p.waitForTimeout(800);
  const one = await toast();
  assert.ok(/^Copied 1 picked video/.test(one), 'one picked reads singular (' + JSON.stringify(one) + ')');
  await seed(50, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pickN('all');
  await clk('qPickCopyBtn'); await p.waitForTimeout(900);
  const many = await toast();
  assert.ok(/^Copied 50 picked videos/.test(many), 'fifty reads the number (' + JSON.stringify(many) + ')');
  await seed(50, 'hi');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pickN('all');
  await clk('qPickCopyBtn'); await p.waitForTimeout(900);
  const hi = await toast();
  assert.ok(hi.indexOf('50 \u091a\u0941\u0928\u0947 \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u0949\u092a\u0940') === 0, 'Hindi counts too (' + JSON.stringify(hi) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS Copy picked counts the rows it copied');
});
