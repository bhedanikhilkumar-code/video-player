// Round 9045 moved this test's tie fixture, not its subject: since round 9043 the chart floors its
// minutes, so the pair this test seeded - 300.4 s and 299.6 s, both "5 min" while the chart rounded -
// now prints "5 min" and "4 min" and is a peak the chart can tell apart. The tie is still made the way
// it always was, by two hours the chart draws identically; the pair is now 305.4 s and 300.2 s.
//
// Round 9042: the peak-hour line picked one hour out of two the chart draws identically. Round 8532
// made exact ties say "Peak hours ... each", but the comparison was on the raw seconds while the
// chart prints whole minutes: an hour of 300 s and an hour of 299 s both read "5 min" on the chart
// and the line named only the first as the peak. Round 7522 settled the same question one line down,
// for the 40% threshold, by comparing what is printed rather than what is stored. The peak follows
// the same rule: two hours the card cannot tell apart are a tie.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const back = (off) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - off); return d; };
  await p.clock.install({ time: new Date(at) });

  const read = async (hours) => {
    const total = Object.values(hours).reduce((a, b) => a + b, 0);
    const days = {}; days[dk(back(0))] = total;
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: s.total, plays: 2, firstDay: s.today, days: s.days, hours: s.hours, videos: { aaaaaaaaaaa: { secs: s.total, plays: 2, title: 'Alpha' } } }));
    }, { hours, days, total, today: dk(back(0)) });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const el = document.getElementById('statsPeakHour');
      const tips = Array.from(document.querySelectorAll('#statsHours [title]')).map((e) => e.getAttribute('title')).filter((x) => x && !/No watching/.test(x));
      return { peak: el && !el.hidden ? el.textContent.replace(/\s+/g, ' ').trim() : '(hidden)', tips };
    });
  };

  // Round 9045: the chart floors since round 9043, so the tie is two hours inside the same floored
  // minute - 305.4 s and 300.2 s both print "5 min" - rather than 300.4 s and 299.6 s, which now
  // print "5 min" and "4 min" and are a peak the chart can tell apart.
  const same = await read({ 20: 305.4, 9: 300.2 });
  assert.deepEqual(same.tips, ['9 AM: 5 min', '8 PM: 5 min'], 'the chart prints both hours the same, got ' + JSON.stringify(same.tips));
  assert.match(same.peak, /^Peak hours: /, 'two hours the chart cannot tell apart are a tie, got ' + JSON.stringify(same.peak));
  assert.match(same.peak, /9 AM/ , 'and both are named, got ' + JSON.stringify(same.peak));
  assert.match(same.peak, /8 PM/, 'and both are named, got ' + JSON.stringify(same.peak));

  // A peak the chart can tell apart is still named alone.
  const clear = await read({ 20: 300, 9: 240 });
  assert.deepEqual(clear.tips, ['9 AM: 4 min', '8 PM: 5 min'], 'the chart prints a clear peak differently, got ' + JSON.stringify(clear.tips));
  assert.match(clear.peak, /^Peak hour: 8 PM/, 'a clear peak still names its hour, got ' + JSON.stringify(clear.peak));

  console.log('PASS 9042: the peak line ties exactly the hours the chart draws the same');
});
