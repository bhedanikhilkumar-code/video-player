// Round 15518 (w5): Move to end and Play next count the rows they moved.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async (n, lang) => {
    await p.evaluate(([n, l]) => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const rows = Array.from({ length: n }, (_, i) => ({ id: ('M' + i + 'mmmmmmmmmm').slice(0, 11), title: 'M ' + i }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [], pls: [] }));
    }, [n, lang]);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1700);
  };
  const clk = (id) => p.evaluate((id) => { const e = document.getElementById(id); if (e) e.click(); }, id);
  const toast = () => p.evaluate(() => (document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || null);
  const pickN = async (n) => {
    const ids = await p.evaluate(() => Array.from(document.querySelectorAll('#queueList li')).filter((li) => li.style.display !== 'none').map((li) => li.getAttribute('data-vid')));
    for (const id of ids.slice(0, n)) {
      await p.evaluate((id) => { const li = document.querySelector('#queueList li[data-vid="' + id + '"]'); const b = li && li.querySelector('.q-pick-box'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }, id);
      await p.waitForTimeout(250);
    }
  };
  const pickLastN = async (n) => {
    const ids = await p.evaluate(() => Array.from(document.querySelectorAll('#queueList li')).filter((li) => li.style.display !== 'none').map((li) => li.getAttribute('data-vid')));
    for (const id of ids.slice(-n)) {
      await p.evaluate((id) => { const li = document.querySelector('#queueList li[data-vid="' + id + '"]'); const b = li && li.querySelector('.q-pick-box'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }, id);
      await p.waitForTimeout(250);
    }
  };
  await seed(4, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pickN(2);
  await clk('qPickEndBtn'); await p.waitForTimeout(900);
  const end2 = await toast();
  assert.ok(/^Moved 2 videos to the end of the queue/.test(end2), 'move to end counts two (' + JSON.stringify(end2) + ')');
  await seed(4, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pickN(1);
  await clk('qPickEndBtn'); await p.waitForTimeout(900);
  const end1 = await toast();
  assert.ok(/^Moved 1 video to the end of the queue/.test(end1), 'and one reads singular (' + JSON.stringify(end1) + ')');
  /* Round 16762 (lane w27): the Play next case picked the first two rows, which are already at the top - the move
     it counted changed nothing, and round 16780 made that state say "Already at the start." instead of counting a move
     that did not happen. The counting this guard is about still holds: the last two rows are lifted to the top. */
  await seed(4, 'en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pickLastN(2);
  await clk('qPickNextBtn'); await p.waitForTimeout(900);
  const next2 = await toast();
  assert.ok(/moved 2 videos to the top/.test(next2), 'play next counts two (' + JSON.stringify(next2) + ')');
  await seed(4, 'hi');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pickN(2);
  await clk('qPickEndBtn'); await p.waitForTimeout(900);
  const hi = await toast();
  assert.ok(hi.indexOf('2 ') === 0 && !/[A-Za-z]/.test(hi.split(' - ')[0]), 'Hindi counts too (' + JSON.stringify(hi) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS Move to end and Play next count the rows they moved');
});
