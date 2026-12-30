/* Round 8530: the insights line named one video "most replayed" when two were tied.

   The line picked the first video whose play count beat the best seen so far, with a strict >, so a
   tie left the first key in the saved stats as "the" most replayed. With Alpha and Beta both at 5
   plays the card read "Most replayed: Alpha (5 plays)" while the list under it showed both rows at
   5 plays - a singular claim about a plural fact, and one that changes with the order the ids happen
   to sit in storage. It now counts the tie and says so, in the app's own words: "Most replayed: 2
   videos (5 plays each)". A clear winner still names the video. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = (() => { const d = new Date(at); d.setHours(0, 0, 0, 0); return dk(d); })();
  await p.clock.install({ time: new Date(at) });

  const insightFor = async (videos, plays, total) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
      const days = {}; days[a.today] = a.total;
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: a.plays, firstDay: a.today, videos: a.videos, days, hours: { 20: a.total } }));
    }, { videos, plays, total, today });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(700);
    return p.evaluate(() => { const e = document.getElementById('statsInsight'); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)'; });
  };

  const two = await insightFor({ aaaaaaaaaaa: { secs: 300, plays: 5, title: 'Alpha' }, bbbbbbbbbbb: { secs: 300, plays: 5, title: 'Beta' } }, 10, 600);
  assert.ok(!/Alpha/.test(two), 'a tie named one video as the most replayed: ' + two);
  assert.ok(/2 videos \(5 plays each\)/.test(two), 'a tie of two should say how many and how often: ' + two);

  const three = await insightFor({ aaaaaaaaaaa: { secs: 200, plays: 4, title: 'Alpha' }, bbbbbbbbbbb: { secs: 200, plays: 4, title: 'Beta' }, ccccccccccc: { secs: 200, plays: 4, title: 'Gamma' } }, 12, 600);
  assert.ok(/3 videos \(4 plays each\)/.test(three), 'a tie of three should say three: ' + three);

  const one = await insightFor({ aaaaaaaaaaa: { secs: 360, plays: 6, title: 'Alpha' }, bbbbbbbbbbb: { secs: 240, plays: 5, title: 'Beta' } }, 11, 600);
  assert.ok(/Alpha \(6 plays\)/.test(one), 'a clear winner should still be named: ' + one);

  console.log('TIE ' + JSON.stringify({ two, three, one }));
  console.log('PASS 8530: a tie for most replayed is counted, not decided by storage order, and a clear winner is still named');
});
