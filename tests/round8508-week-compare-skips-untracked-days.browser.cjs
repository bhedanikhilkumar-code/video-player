// Round 8508: the This week line compared the same weekdays of last week even when those days came
// before the device started tracking - a phone that began on a Wednesday read "100% more than last
// week" against days it had never seen. A weekday is compared only when last week's one was tracked,
// and the comparison names the days it covers when that is fewer than the week so far.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => dk(new Date(Date.now() - n * 86400000));
  const seed = async (firstDay, tracked = 10) => {
    const days = {}; for (let i = 0; i < tracked; i++) days[ago(i)] = 1200;
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    }, { total: 12000, plays: 10, firstDay, videos: { dQw4w9WgXcQ: { secs: 12000, plays: 10, title: 'T' } }, days, hours: { 20: 12000 } });
    await boot();
    return p.evaluate(() => {
      const e = document.getElementById('statsWeek');
      return [].map.call(e.querySelectorAll('.vp-piece3469'), (n) => n.textContent);
    });
  };
  const dow = (new Date().getDay() + 6) % 7;
  // Tracking began nine days ago, so last week's early weekdays were never seen. Both weeks hold the
  // same three tracked weekdays at 20 min each, so the honest answer is "same as last week".
  const part = await seed(ago(9));
  // The week total is the calendar week so far, so how large it is depends on the weekday: the seed
  // puts 20 min on each of the last ten days, and the week so far holds dow + 1 of them. This used to
  // assert "2 hr" outright, which is only true on a Saturday.
  const weekMins = (dow + 1) * 20;
  const weekText = weekMins >= 60
    ? Math.floor(weekMins / 60) + ' hr' + (weekMins % 60 ? ' ' + (weekMins % 60) + ' min' : '')
    : weekMins + ' min';
  assert.equal(part[0], 'This week: ' + weekText, 'the week total is the calendar week so far, got ' + JSON.stringify(part));
  const trackedInBoth = Math.min(dow + 1, 3);
  const mins = (m) => m >= 60 ? Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';
  // The note names the span only when the comparison covers fewer days than the week so far. Tracking
  // began nine days ago, so on a Monday or a Tuesday last week's matching weekdays were all seen and the
  // note is correctly absent; from Wednesday on it covers three days of a longer week and must say so.
  // Round 9602 also names the figure it compared, and draws that figure as a piece of its own so a long
  // one wraps at 320 px instead of being clipped inside an unbreakable piece. The note is still one
  // sentence to a reader, so it is read across the pieces the card draws it in.
  const note = trackedInBoth < dow + 1
    ? 'same as last week (' + trackedInBoth + ' ' + (trackedInBoth === 1 ? 'day' : 'days') + ', ' + mins(trackedInBoth * 20) + ')'
    : 'same as last week';
  const noteText = part.slice(1).filter((t) => t && t.trim()).join(' ').replace(/\s+/g, ' ').trim();
  assert.equal(noteText, note,
    'the comparison covers only the weekdays both weeks tracked, says so only when that is fewer, and names the figure it compared, got ' + JSON.stringify(part));

  // A device that has been tracking for weeks compares the whole week so far, with no day note.
  // A device tracking for weeks compares every weekday, with no day note. The seed puts the same 20 min
  // on each of the last ten days, so the matched weekdays of the two weeks are equal and the honest
  // comparison is "same as last week" - the old expectation of "100% more" never followed from this seed.
  // Ten days of rows do not cover last week: Monday of last week is ten days back, so this week's Monday
  // had nothing to be compared with and the card read "33% more than last week" against three matched
  // days. A device tracking for weeks has rows for the whole of last week, so the seed spans fourteen days
  // and the comparison covers the same four weekdays on both sides.
  const whole = await seed(ago(40), 14);
  assert.equal(whole[1], 'same as last week', 'a fully tracked week needs no note, got ' + JSON.stringify(whole));
  assert.equal(whole[2], undefined, 'a fully tracked week draws no compared figure, got ' + JSON.stringify(whole));
  console.log('PASS the week comparison skips days before tracking began and names its span');
});
