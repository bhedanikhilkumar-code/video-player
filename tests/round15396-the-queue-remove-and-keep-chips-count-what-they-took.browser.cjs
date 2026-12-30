// Round 15396 (w5): the queue's Remove and Keep-only-picked say how many rows they took.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async (n, lang) => {
    await p.evaluate(([n, l]) => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const rows = Array.from({ length: n }, (_, i) => ({ id: ('Q' + i + 'qqqqqqqqqq').slice(0, 11), title: 'Q ' + i }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [], pls: [] }));
    }, [n, lang]);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };
  const clk = (id) => p.evaluate((id) => { const e = document.getElementById(id); if (e) e.click(); }, id);
  const pick = async (n) => {
    const ids = await p.evaluate(() => Array.from(document.querySelectorAll('#queueList li')).filter((li) => li.style.display !== 'none').map((li) => li.getAttribute('data-vid')));
    for (const id of ids.slice(0, n)) {
      await p.evaluate((id) => {
        const li = document.querySelector('#queueList li[data-vid="' + id + '"]');
        const b = li && li.querySelector('.q-pick-box');
        if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
      }, id);
      await p.waitForTimeout(350);
    }
  };
  const toast = () => p.evaluate(() => (document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || null);
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.length);
  await seed(6, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pick(2);
  await clk('qPickRemoveBtn'); await p.waitForTimeout(900);
  const rm = await toast();
  assert.ok(/^Removed 2 videos from the queue/.test(rm), 'Remove names the two it took (' + JSON.stringify(rm) + ')');
  assert.equal(await store(), 4, 'and two rows really left the queue');
  await seed(2, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pick(1);
  await clk('qPickRemoveBtn'); await p.waitForTimeout(900);
  const rm1 = await toast();
  assert.ok(/^Removed 1 video from the queue/.test(rm1), 'one row reads singular (' + JSON.stringify(rm1) + ')');
  await seed(6, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pick(2);
  await clk('qPickKeepBtn292'); await p.waitForTimeout(900);
  const keep = await toast();
  assert.ok(/^Kept the picked videos and removed 4/.test(keep), 'Keep names what it removed (' + JSON.stringify(keep) + ')');
  assert.equal(await store(), 2, 'and two rows are left');
  await seed(6, 'hi');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pick(2);
  await clk('qPickRemoveBtn'); await p.waitForTimeout(900);
  const hi = await toast();
  assert.ok(hi.indexOf('कतार से 2 वीडियो हटाए') === 0, 'Hindi counts too (' + JSON.stringify(hi) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the queue Remove and Keep chips count what they took');
});
