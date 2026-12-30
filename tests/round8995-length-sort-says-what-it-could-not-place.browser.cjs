// Round 8995: a length sort can only place the rows whose length is known. With four of nine known, the
// other five sat at the bottom in an order the person could not predict and nothing said why. The line
// gives the count the sort could not place and names that order, shows only while a length sort is on,
// and goes away when every row has a length. One unplaced video reads as one, not as "1 videos".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (favs) => p.evaluate((f) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [], favs: f }));
  }, favs);
  const say = async () => p.evaluate(() => {
    const el = document.getElementById('favLenSay8995');
    return el ? { hidden: el.hidden, text: String(el.textContent || '').trim() } : null;
  });
  const known = (id, title, dur, ts) => ({ id, title, dur, ts });

  // Four known lengths, five unknown: the count is the five the sort could not place.
  await seed([
    known('dQw4w9WgXcQ', 'Alpha', 900, 5), known('dQw4w9WgXc2', 'Bravo', 300, 4),
    known('dQw4w9WgXc3', 'Charlie', 1800, 3), known('dQw4w9WgXc4', 'Delta', 60, 2),
    { id: 'dQw4w9WgXc5', title: 'Echo', ts: 1 }, { id: 'dQw4w9WgXc6', title: 'Foxtrot', ts: 0 },
    { id: 'dQw4w9WgXc7', title: 'Golf' }, { id: 'dQw4w9WgXc8', title: 'Hotel' }, { id: 'dQw4w9WgXc9', title: 'India' }
  ]);
  await boot();
  assert.equal((await say()) === null || (await say()).hidden, true, 'no line until a length sort is on');
  await p.evaluate(() => document.getElementById('favSortLenBtn').click());
  await p.waitForTimeout(500);
  let s = await say();
  assert.equal(s.text, '5 videos have no length yet - they sit at the end, in the order you saved them.', 'the line gives the count and the order (' + JSON.stringify(s) + ')');
  assert.equal(s.hidden, false, 'and it is showing');

  // One unknown row reads as one.
  await seed([
    known('dQw4w9WgXcQ', 'Alpha', 900, 5), known('dQw4w9WgXc2', 'Bravo', 300, 4),
    known('dQw4w9WgXc3', 'Charlie', 1800, 3), { id: 'dQw4w9WgXc5', title: 'Echo', ts: 1 }
  ]);
  await boot();
  await p.evaluate(() => document.getElementById('favSortLenBtn').click());
  await p.waitForTimeout(500);
  s = await say();
  assert.equal(s.text, '1 video has no length yet - it sits at the end.', 'one unplaced video is not "1 videos" (' + JSON.stringify(s) + ')');

  // Every row has a length: nothing to say.
  await seed([
    known('dQw4w9WgXcQ', 'Alpha', 900, 5), known('dQw4w9WgXc2', 'Bravo', 300, 4),
    known('dQw4w9WgXc3', 'Charlie', 1800, 3)
  ]);
  await boot();
  await p.evaluate(() => document.getElementById('favSortLenBtn').click());
  await p.waitForTimeout(500);
  s = await say();
  assert.equal(s.hidden, true, 'with every length known the line goes away (' + JSON.stringify(s) + ')');
  assert.equal(s.text, '', 'and says nothing');
  console.log('PASS a length sort says how many rows it could not place, in both numbers, and only while it is on');
}).catch((e) => { console.error(e); process.exitCode = 1; });
