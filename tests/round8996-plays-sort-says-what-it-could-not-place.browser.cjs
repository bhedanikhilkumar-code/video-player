// Round 8996: the plays sort can only place the videos that have been played. The never-played ones went
// to the end in the order they were saved and only the toast named the sort, so nothing said why those
// rows were there. A never-played video is a missing fact, not a zero. The line gives the count in both
// numbers and goes away when every video has been played or the plays sort is off.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (favs, videos, total) => p.evaluate(([f, v, t]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: t, videos: v }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [], favs: f }));
  }, [favs, videos, total]);
  const say = async () => p.evaluate(() => {
    const el = document.getElementById('favLenSay8995');
    return el ? { hidden: el.hidden, text: String(el.textContent || '').trim() } : null;
  });
  const row = (id, title, ts) => ({ id, title, dur: 900, ts });

  // Two played, two never played.
  await seed([
    row('dQw4w9WgXcQ', 'Alpha', 5), row('dQw4w9WgXc2', 'Bravo', 4),
    row('dQw4w9WgXc4', 'Delta', 3), row('dQw4w9WgXc5', 'Echo', 2)
  ], { dQw4w9WgXcQ: { plays: 3 }, dQw4w9WgXc2: { plays: 1 } }, 4);
  await boot();
  assert.equal((await say()) === null || (await say()).hidden, true, 'no line until the plays sort is on');
  await p.evaluate(() => document.getElementById('favSortPlaysBtn').click());
  await p.waitForTimeout(700);
  let s = await say();
  assert.equal(s.text, '2 videos have never been played - they sit at the end, in the order you saved them.', 'the line gives the count and the order (' + JSON.stringify(s) + ')');
  assert.equal(s.hidden, false, 'and it is showing');

  // One never-played video reads as one.
  await seed([
    row('dQw4w9WgXcQ', 'Alpha', 5), row('dQw4w9WgXc2', 'Bravo', 4), row('dQw4w9WgXc5', 'Echo', 2)
  ], { dQw4w9WgXcQ: { plays: 3 }, dQw4w9WgXc2: { plays: 1 } }, 4);
  await boot();
  await p.evaluate(() => document.getElementById('favSortPlaysBtn').click());
  await p.waitForTimeout(700);
  s = await say();
  assert.equal(s.text, '1 video has never been played - it sits at the end.', 'one is not "1 videos" (' + JSON.stringify(s) + ')');

  // Every video has been played: nothing to say.
  await seed([
    row('dQw4w9WgXcQ', 'Alpha', 5), row('dQw4w9WgXc2', 'Bravo', 4), row('dQw4w9WgXc5', 'Echo', 2)
  ], { dQw4w9WgXcQ: { plays: 3 }, dQw4w9WgXc2: { plays: 1 }, dQw4w9WgXc5: { plays: 2 } }, 6);
  await boot();
  await p.evaluate(() => document.getElementById('favSortPlaysBtn').click());
  await p.waitForTimeout(700);
  s = await say();
  assert.equal(s.hidden, true, 'with every video played the line goes away (' + JSON.stringify(s) + ')');
  console.log('PASS a plays sort says how many videos it could not place, in both numbers, and only while it is on');
}).catch((e) => { console.error(e); process.exitCode = 1; });
