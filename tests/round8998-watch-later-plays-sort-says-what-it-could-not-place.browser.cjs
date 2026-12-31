// Round 8998: Watch later's plays sort leaves the never-played videos at the end. It records that choice in
// vp-ldir5655.v1, which the line beside the chips can read, so Watch later now says how many it could not
// place in the same words favourites uses.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 4, videos: { dQw4w9WgXcQ: { plays: 2 }, dQw4w9WgXc2: { plays: 1 } } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [], queue: [], hist: [],
      later: [
        { id: 'dQw4w9WgXcQ', title: 'Alpha', dur: 900, ts: 3 },
        { id: 'dQw4w9WgXc2', title: 'Bravo', dur: 900, ts: 2 },
        { id: 'dQw4w9WgXc5', title: 'Echo', dur: 900, ts: 1 }
      ]
    }));
  });
  await boot();
  const say = async () => p.evaluate(() => {
    const el = document.getElementById('laterLenSay8995');
    return el ? { hidden: el.hidden, text: String(el.textContent || '').trim() } : null;
  });
  assert.equal((await say()) === null || (await say()).hidden, true, 'Watch later says nothing until its plays sort is on');
  await p.evaluate(() => document.getElementById('laterSortPlaysBtn').click());
  await p.waitForTimeout(700);
  const s = await say();
  assert.equal(s.text, '1 video has never been played - it sits at the end.', 'Watch later names the one it could not place (' + JSON.stringify(s) + ')');
  assert.equal(s.hidden, false, 'and it is showing');
  console.log('PASS Watch later names how many videos its plays sort could not place');
}).catch((e) => { console.error(e); process.exitCode = 1; });
