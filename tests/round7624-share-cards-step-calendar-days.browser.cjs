const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // New York, 00:30 on the morning after the clocks went forward: a day grid built from 24-hour
  // steps lands an hour off, so both share cards would label their bars a day out.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await p.clock.install({ time: new Date('2027-03-15T04:30:00Z') });
  await p.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1800, plays: 3, firstDay: '2027-03-01', videos: { aaaaaaaaaaa: { secs: 1800, plays: 3, title: 'A' } }, days: { '2027-03-13': 900, '2027-03-14': 600, '2027-03-15': 300 }, hours: { 20: 1800 } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  });
  await p.setViewportSize({ width: 390, height: 1200 });
  await boot();
  const out = await p.evaluate(async () => {
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t) { try { window.__drawn.push(String(t)); } catch (e) {} return orig.apply(this, arguments); };
    const grab = async (id) => {
      window.__drawn = [];
      const b = document.getElementById(id); if (!b) return [];
      b.click();
      await new Promise((r) => setTimeout(r, 500));
      return window.__drawn.slice();
    };
    const bb = document.getElementById('statsBtn'); if (bb) bb.click();
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    await new Promise((r) => setTimeout(r, 400));
    const week = await grab('weekCardBtn');
    const month = await grab('monthCardBtn294');
    CanvasRenderingContext2D.prototype.fillText = orig;
    return { week, month };
  });

  // Round 7624: both card images step whole calendar days, so a card made the morning after a
  // clock change names the right seven (or thirty) days.
  const wRange = out.week.find((s) => /^[A-Z][a-z]{2} \d+ - [A-Z][a-z]{2} \d+$/.test(s));
  console.log('week card range "' + wRange + '" drew ' + JSON.stringify(out.week));
  assert.equal(wRange, 'Mar 9 - Mar 15', 'the week card covers the seven calendar days, got ' + JSON.stringify(out.week.slice(0, 6)));
  const letters = out.week.filter((s) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(s));
  assert.deepEqual(letters, ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'], 'seven consecutive weekdays ending today, got ' + JSON.stringify(letters));
  assert.ok(out.week.includes('15 min') && out.week.includes('10 min'), 'the 13th and the 14th keep their own bars, got ' + JSON.stringify(out.week));

  const mRange = out.month.find((s) => /^[A-Z][a-z]{2} \d+ - [A-Z][a-z]{2} \d+$/.test(s));
  console.log('month card range "' + mRange + '" drew ' + JSON.stringify(out.month));
  assert.equal(mRange, 'Feb 14 - Mar 15', 'the month card covers the thirty calendar days, got ' + JSON.stringify(out.month.slice(0, 6)));
  const nums = out.month.filter((s) => /^\d{1,2}$/.test(s)).map(Number);
  const expected = [];
  for (let d = 14; d <= 28; d++) expected.push(d);
  for (let d = 1; d <= 15; d++) expected.push(d);
  assert.deepEqual(nums, expected, 'thirty consecutive days, none repeated or skipped, got ' + JSON.stringify(nums));
});
