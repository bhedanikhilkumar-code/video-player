/* Round 8552: a streak that reached the oldest kept day is a lower bound and says so.

   The goal streak walks the day totals the device keeps, and pruneDays() drops anything older than 100
   days - so a run that reaches the oldest kept day stopped for want of data, not because a day fell
   short. The goal line, the today strip and both share cards printed it as a flat count, a claim smaller
   than the truth and silent about why. The other half matters just as much: a streak that ends on a day
   the device does hold keeps its flat count, with no hedge. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-15T20:30:00') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const seed = (o) => {
    const daysBack = o.daysBack, tail = o.tail;
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const days = {};
    for (let i = 0; i < daysBack; i++) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days[key(d)] = 1200; }
    // A day the device still holds with no watching on it, which is what ends a streak honestly - for the
    // goal streak and for the cards' any-watching streak alike.
    if (tail) { const d = new Date('2027-05-15T20:30:00'); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - tail); delete days[key(d)]; }
    const keys = Object.keys(days).sort();
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {}, goalMin: 15 }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: daysBack * 1200, plays: 20, firstDay: keys[0], videos: { aaaaaaaaaaa: { secs: daysBack * 1200, plays: 20, title: 'Alpha' } }, days, hours: { 20: daysBack * 1200 } }));
  };
  const read = () => p.evaluate(async () => {
    const b = document.getElementById('statsBtn'); if (b) b.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const g = (id) => { const e = document.getElementById(id); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
    const strip = document.getElementById('todayStrip');
    // The month card paints its streak; capture what it draws rather than trusting the source.
    const painted = [];
    const proto = CanvasRenderingContext2D.prototype, orig = proto.fillText;
    proto.fillText = function (t) { painted.push(String(t)); return orig.apply(this, arguments); };
    const card = document.getElementById('monthCardBtn294'); if (card) card.click();
    await new Promise((r) => setTimeout(r, 700));
    proto.fillText = orig;
    return { goal: g('goalStatus'), strip: strip ? strip.textContent.replace(/\s+/g, ' ').trim() : '', painted };
  });

  // 130 days that all met the goal: the walk can only reach the 100 the device keeps.
  await p.evaluate(seed, { daysBack: 130, tail: 0 });
  await boot();
  const capped = await read();
  assert.match(capped.goal, /at least 100 day goal streak/, 'the goal line states a capped streak as a fact: ' + JSON.stringify(capped.goal));
  assert.match(capped.strip, /at least 100 day goal streak/, 'the today strip states a capped streak as a fact: ' + JSON.stringify(capped.strip));
  assert.ok(capped.painted.some((t) => /^at least 100 days watched in a row$/.test(t)), 'the month card states a capped streak as a fact: ' + JSON.stringify(capped.painted.filter((t) => /row|streak/i.test(t))));

  // Five days that met the goal, ended by a day the device holds: the count is a fact, with no hedge.
  await p.evaluate(seed, { daysBack: 20, tail: 5 });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const plain = await read();
  assert.match(plain.goal, /🔥 5 day goal streak/, 'the goal line hedged a streak that ended on a known day: ' + JSON.stringify(plain.goal));
  assert.ok(plain.goal.indexOf('at least') === -1, 'the goal line says "at least" about a streak that ended on a day it holds: ' + JSON.stringify(plain.goal));
  assert.match(plain.strip, /🔥 5 day goal streak/, 'the today strip hedged a streak that ended on a known day: ' + JSON.stringify(plain.strip));
  assert.ok(plain.painted.some((t) => /^5 days watched in a row$/.test(t)), 'the month card hedged a streak that ended on a known day: ' + JSON.stringify(plain.painted.filter((t) => /row|streak/i.test(t))));

  console.log('CAPPED ' + JSON.stringify([capped.goal, capped.painted.filter((t) => /row/.test(t))]));
  console.log('PLAIN ' + JSON.stringify([plain.goal, plain.painted.filter((t) => /row/.test(t))]));
  console.log('PASS 8552: a streak that reached the kept edge says at least, and one that ended on a known day stays flat');
});
