const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.clock.install({ time: new Date('2027-05-16T20:30:00Z') });
  await p.setViewportSize({ width: 390, height: 1200 });
  const seed = (todaySecs, rowsAgo) => p.evaluate((s) => {
    const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const now = Date.now();
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 900, plays: 2, firstDay: '2027-05-01', videos: { aaaaaaaaaaa: { secs: 900, plays: 2, title: 'A' } }, days: { [dk(new Date())]: s.todaySecs }, hours: { 20: 900 } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: s.rowsAgo.map((n, i) => ({ id: 'vid' + i + 'aaaaaaa', title: 'Row ' + i, ts: now - n * 86400000 - 60000, t: 30, done: false })) }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { todaySecs, rowsAgo });
  const read = (openId, boxId) => p.evaluate(async (s) => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const b = document.getElementById(s.openId); if (b) b.click();
    await new Promise((r) => setTimeout(r, 400));
    const e = document.getElementById(s.boxId);
    return e ? e.value : '(missing)';
  }, { openId, boxId });

  // A day watched for less than a second, with a video row to list.
  await seed(0.4, [0]);
  await boot();
  const today = await read('recapBtn', 'recapBox');
  // Round 7648: the header wrote "0 sec" beside the one video it lists - the wording rounds 3445,
  // 3478 and 3482 took off every other surface. With no whole second there is no time to print.
  assert.ok(!/0 sec/.test(today), 'today\'s recap never says 0 sec, got ' + JSON.stringify(today));
  assert.match(today, /Watched: 1 video/, 'it names the video it has, got ' + JSON.stringify(today));

  // A day with watching but no row of its own in Recently watched.
  await seed(900, [3]);
  await boot();
  const today2 = await read('recapBtn', 'recapBox');
  // Round 7648: the header appended ", 0 videos" to a day of watching whose rows sit under an
  // older day - the words round 7620 removed from the week recap's day lines.
  assert.ok(!/0 videos/.test(today2), 'today\'s recap never says 0 videos, got ' + JSON.stringify(today2));
  assert.match(today2, /Watched: 15 min\n/, 'it shows the time alone, got ' + JSON.stringify(today2));

  // The week recap's day line for that sub-second day.
  await seed(0.4, [0]);
  await boot();
  const week = await read('wrecapBtn', 'wrecapBox');
  assert.ok(!/0 sec/.test(week), 'the week recap never says 0 sec, got ' + JSON.stringify(week));
  assert.match(week, /- 1 video/, 'the sub-second day names its video, got ' + JSON.stringify(week));
});
