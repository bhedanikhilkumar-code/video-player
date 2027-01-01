// Round 16271 (w31): today's list ticks off a video finished in a row the device holds.
//
// Measured on the tip that carries 15399 and 15380 at 390x844, the history size at 20 and 25 videos all watched today,
// the first five of them (the earliest this morning) now beyond the size: two of those five sit on today's list, and the
// card read "0 of 3 done" with "Play" on both - the same two videos the app counts as finished today everywhere else.
//
// Reaching it is ordinary: watch more videos today than the size draws, and this morning's rows fall out of the list
// while their day is still today.
//
// The guard pins, at 390 and at 320, in one seed: of three videos on today's list, the two finished today in rows the
// size set aside are ticked off and counted, and the one not finished is offered Play and left uncounted.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

// 25 videos all watched today, newest first as the app writes them; the earliest five (beyond the size of 20) are finished
function hist() {
  const now = Date.now();
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'history video number ' + i, ts: now - i * 60000, t: 40, dur: 600, done: i >= 20 });
  return h;
}
// today's list: two finished videos whose rows the size set aside, and one drawn row not finished
function today() {
  // Round 16348 (w12): the day this seeds has to be the day the app compares, and the app builds that from the local
  // clock (getFullYear/getMonth/getDate). toISOString is UTC: after midnight in Asia/Kolkata it names yesterday, the
  // app starts a fresh list, and these guards read red at 01:30 while they were green the same afternoon.
  const d0 = new Date();
  const dk = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);
  return { d: dk, v: [
    { id: 'vid00000020', t: 'history video number 20' },
    { id: 'vid00000021', t: 'history video number 21' },
    { id: 'vid00000000', t: 'history video number 0' },
  ] };
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async () => {
      await p.evaluate(({ h, td }) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
        localStorage.setItem('vp-today.v1', JSON.stringify(td));
      }, { h: hist(), td: today() });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      const said = await p.evaluate(() => {
        const card = document.getElementById('todayCard');
        if (card) card.open = true;
        return new Promise((r) => setTimeout(() => {
          const list = document.getElementById('tdList');
          const rows = list ? Array.prototype.slice.call(list.children) : [];
          r({
            prog: ((document.getElementById('tdProg') || {}).textContent || '').trim(),
            rows: rows.length,
            doneRows: rows.filter((x) => /Done/.test(x.textContent || '')).length,
            playRows: rows.filter((x) => /Play/.test(x.textContent || '')).length,
          });
        }, 1200));
      });
      assert.equal(said.rows, 3, '(' + width + ') the list shows its three videos: ' + JSON.stringify(said));
      assert.equal(said.doneRows, 2, '(' + width + ') the two finished today are ticked off: ' + JSON.stringify(said));
      assert.equal(said.playRows, 1, '(' + width + ') the unfinished one is offered Play: ' + JSON.stringify(said));
      assert.match(said.prog, /^2 of 3 done$/, '(' + width + ') and the count says two of three: ' + JSON.stringify(said.prog));
    }
    console.log('PASS todays-list-ticks-off-a-held-row: a video finished today ticks off wherever its history row lives, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
