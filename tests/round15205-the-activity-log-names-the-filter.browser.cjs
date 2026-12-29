/* <NUM> (w11): the Activity log's empty line must not claim nothing was ever logged while a chip is hiding entries.
   Measured on the card's own lines: three logged favourites changes, the Queue chip pressed, and the card said
   "Nothing logged yet - changes to your queue, Watch later and Favourites show up here." over a store holding three. */
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const now = Date.now();
  const favsLog = [
    { t: now - 5 * 60000, l: 'favs', k: 'a', x: ['Alpha fav'], n: 1 },
    { t: now - 65 * 60000, l: 'favs', k: 'a', x: ['Bravo fav'], n: 1 },
    { t: now - 26 * 3600e3, l: 'favs', k: 'r', x: ['Charlie fav'], n: 1 }
  ];
  const queueLog = [{ t: now - 9 * 60000, l: 'queue', k: 'a', x: ['Queued one'], n: 1 }];
  const seed = async (log) => {
    await p.evaluate((L) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-activity.v1', JSON.stringify(L));
    }, log);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { const c = document.getElementById('activityCard'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
    await p.waitForTimeout(600);
  };
  const read = () => p.evaluate(() => {
    const ul = document.getElementById('alList'), emp = document.getElementById('alEmpty');
    return { rows: ul ? ul.querySelectorAll('li').length : -1,
             empHidden: emp ? emp.hidden : null,
             empText: emp ? (emp.innerText || emp.textContent || '').replace(/\s+/g, ' ').trim() : '' };
  });
  const chip = async (label) => {
    await p.evaluate((l) => { const b = Array.from(document.querySelectorAll('#alChips button')).find(x => (x.textContent || '').trim() === l); if (b) b.click(); }, label);
    await p.waitForTimeout(500);
    return read();
  };

  await seed(favsLog);
  const all = await read();
  assert(all.rows === 3, 'the log shows its three rows on All, got ' + all.rows);
  assert(all.empHidden === true, 'no empty line on All, got hidden=' + all.empHidden);
  const q = await chip('Queue');
  assert(q.rows === 0, 'the Queue chip hides every row, got ' + q.rows);
  assert(q.empHidden === false, 'the card says something with no rows on screen, got hidden=' + q.empHidden);
  assert(/Nothing logged for Queue yet/.test(q.empText), 'the empty line names the chip it is filtered by, got: ' + q.empText);
  assert(/\b3\b/.test(q.empText), 'the empty line names how many entries the other lists hold, got: ' + q.empText);
  assert(!/Nothing logged yet - changes to your queue/.test(q.empText), 'the whole-log claim is gone under a chip, got: ' + q.empText);
  const l2 = await chip('Watch later');
  assert(l2.rows === 0 && /Nothing logged for Watch later yet/.test(l2.empText), 'the Watch later chip says the same thing, got: ' + l2.empText);
  const back = await chip('All');
  assert(back.rows === 3 && back.empHidden === true, 'back on All the three rows return with no empty line, got ' + back.rows + ' hidden=' + back.empHidden);

  await seed(queueLog);
  const qOnly = await chip('Queue');
  assert(qOnly.rows === 1, 'a queue-only log still shows its row under the Queue chip, got ' + qOnly.rows);
  const favsEmpty = await chip('Favourites');
  assert(favsEmpty.rows === 0, 'the Favourites chip has nothing to show, got ' + favsEmpty.rows);
  assert(/Nothing logged for Favourites yet/.test(favsEmpty.empText), 'and says so by name, got: ' + favsEmpty.empText);
  assert(/\b1\b/.test(favsEmpty.empText), 'naming the one entry the other list holds, got: ' + favsEmpty.empText);
});
