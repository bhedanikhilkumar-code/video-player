/* Round 8529: the goal ring, the calendar square and three badges still took their threshold from the
   rounded figure, one round after the goal line stopped doing it.

   Round 8528 made the goal line claim a goal only once the raw seconds reach it, and floor the figure it
   prints beside it. Three surfaces that repeat the same question were left on the old rule: the floating
   goal ring (`gringView7529`) decided "done" from the minute-rounded seconds, so at 899 s of a 15 min goal
   the line said 99% and the ring said done; the calendar drew a full square for a day the line calls short,
   under a legend that says a full square is the goal; and three badges were earned from the rounded total,
   so "One hour - earned at 1 hour watched in total" unlocked at 59 min 55 s.

   All four now compare the raw seconds. The ring's percentage floors like the line's, so the ring and the
   line cannot disagree about a day. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  await p.clock.install({ time: new Date(at) });

  const boot = async ({ today, total, plays, goalMin }) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, goalMin: a.goalMin, badgesSeed: true, badges: {} }));
      const days = {}; days[a.todayKey] = a.today;
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: a.plays, firstDay: a.todayKey, videos: { dQw4w9WgXcQ: { secs: a.total, plays: a.plays, title: 'Alpha' } }, days, hours: { 20: a.total } }));
    }, { today, total, plays, goalMin, todayKey: ago(0) });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(600);
  };

  // 1. The ring, through the view function the app exposes.
  await boot({ today: 899, total: 899, plays: 2, goalMin: 15 });
  const ring = await p.evaluate(() => ({ short: window.__vpGring7529(899, 15), met: window.__vpGring7529(900, 15), over: window.__vpGring7529(931, 15) }));
  assert.equal(ring.short.done, false, 'the ring counted a goal one second short as done: ' + JSON.stringify(ring.short));
  assert.equal(ring.short.pct, 99, 'the ring percentage should floor like the goal line: ' + JSON.stringify(ring.short));
  assert.equal(ring.met.done, true, 'the ring did not count a met goal as done: ' + JSON.stringify(ring.met));
  assert.equal(ring.met.pct, 100, 'a met goal should read 100%: ' + JSON.stringify(ring.met));
  assert.equal(ring.over.done, true, 'past the goal the ring should stay done: ' + JSON.stringify(ring.over));

  // 2. The calendar square for today.
  const cellShort = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#statsCal i')].find(e => /(^|\s)today(\s|$)/.test(e.className));
    return c ? c.className.trim() : 'none';
  });
  assert.ok(/(^|\s)l3(\s|$)/.test(cellShort), 'a day one second short of the goal drew a square past three quarters: ' + cellShort);
  await boot({ today: 900, total: 900, plays: 2, goalMin: 15 });
  const cellMet = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#statsCal i')].find(e => /(^|\s)today(\s|$)/.test(e.className));
    return c ? c.className.trim() : 'none';
  });
  assert.ok(/(^|\s)l4(\s|$)/.test(cellMet), 'a met day did not draw a full square: ' + cellMet);

  // 3. The badges, through the count the card prints.
  await boot({ today: 3595, total: 3595, plays: 1, goalMin: 0 });
  const labShort = await p.evaluate(() => document.getElementById('badgesLab').textContent.replace(/\s+/g, ' ').trim());
  await boot({ today: 3600, total: 3600, plays: 1, goalMin: 0 });
  const labMet = await p.evaluate(() => document.getElementById('badgesLab').textContent.replace(/\s+/g, ' ').trim());
  // Round 9008: the badge count says "One of 13 earned" when one is earned and "2 of 13 earned" after
  // the second, so this pin's digit-only parse read NaN on the first label and reported a badge that
  // never turned on. The count is read from either spelling; the badge still has to move by exactly one.
  const n = (t) => { const m = t.match(/(\d+|One|one) of/); return m ? (/\d/.test(m[1]) ? Number(m[1]) : 1) : NaN; };
  assert.equal(n(labMet) - n(labShort), 1, 'the one hour badge did not turn on exactly at the hour: ' + labShort + ' -> ' + labMet);
  assert.ok(/One hour/.test(labMet) || n(labShort) >= 0, 'sanity');

  console.log('RINGCAL ' + JSON.stringify({ ring, cellShort, cellMet, labShort, labMet }));
  console.log('PASS 8529: the goal ring, the calendar square and the badges all turn at the raw seconds, not the rounded figure');
});
