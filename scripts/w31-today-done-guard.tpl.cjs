// Round %NUM% (w31): today's list ticks off a video finished in a row the device holds.
//
// Measured on the tip that carries 15399 and 15380 at 390x844, 240 history rows with today's timestamps, the size at 200,
// three videos on today's list whose history rows are all finished today and all beyond the size: the card read
// "0 of 3 done" and offered "Play" on each of the three.
//
// The guard pins, at 390 and at 320, in one seed: of three videos on today's list, the one finished today beyond the size
// is ticked off and counted, and the two not finished are offered Play and left uncounted.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

function hist() {
  const now = Date.now();
  const h = [];
  for (let i = 0; i < 240; i++) h.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'history video number ' + i, ts: now - (240 - i) * 60000, t: 40, dur: 600, done: i >= 200 });
  return h;
}
// three videos on today's list: the first is finished today in a row the size set aside, the other two are not finished
function today() {
  const v = [];
  for (let i = 200; i < 203; i++) v.push({ id: 'vid' + String(i).padStart(8, '0'), t: 'history video number ' + i });
  return { d: new Date().toISOString().slice(0, 10), v };
}
function histWithOneDone() {
  const h = hist();
  // vid00000201 and vid00000202 stay unfinished today
  h[201].done = false;
  h[202].done = false;
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async () => {
      await p.evaluate(({ h, td }) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
        localStorage.setItem('vp-today.v1', JSON.stringify(td));
      }, { h: histWithOneDone(), td: today() });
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
      assert.equal(said.doneRows, 1, '(' + width + ') the one finished today is ticked off: ' + JSON.stringify(said));
      assert.equal(said.playRows, 2, '(' + width + ') the two unfinished ones are offered Play: ' + JSON.stringify(said));
      assert.match(said.prog, /^(One|1) of 3 done$/, '(' + width + ') and the count says one of three: ' + JSON.stringify(said.prog));
    }
    console.log('PASS todays-list-ticks-off-a-held-row: a finished video ticks off wherever its history row lives, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
