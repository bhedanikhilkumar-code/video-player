// Round NNNNN (w11): a fresh load of the same video counts as a start.
//
// The play counter (round 7539) counts one play per start and not one per resume, and it tells them apart by remembering
// the id it counted last: a pause and resume inside one player session is the same id, so it does not count, and the
// player's ended state clears the mark so a replay counts. A load is neither of those. Loading the same video again builds
// a new player - loadVideo removes the old iframe and sets a fresh src - so the person has started the video again, and the
// counter skipped it: measured on the base, loading A, playing it, loading A again and playing it again leaves
// vp-stats.v1 at A plays 1 while the person has started A twice.
//
// The rule is written down in the counter's comment rather than left to the next reader, and this guard holds both halves:
// the second load counts, and a pause and resume inside one load still does not.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const B = 'abc123xyz00';

test(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await fake.install(p);

  const load = async (id) => {
    await p.evaluate((id) => {
      document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + id;
      document.getElementById('loadBtn').click();
    }, id);
    await p.waitForTimeout(2000);
    return fake.playerFrame(p);
  };
  const post = async (frame, info) => { await frame.evaluate((i) => reply({ event: 'onStateChange', info: i }), info); await p.waitForTimeout(900); };
  const plays = (id) => p.evaluate((id) => {
    const s = JSON.parse(localStorage.getItem('vp-stats.v1') || '{}');
    return ((s.videos || {})[id] || {}).plays || 0;
  }, id);

  const f1 = await load(A);
  await post(f1, 1);
  assert.equal(await plays(A), 1, 'the first load of A counts one play');

  const f2 = await load(A);
  await post(f2, 1);
  assert.equal(await plays(A), 2, 'a fresh load of the same video is a second start, so it counts: ' + JSON.stringify(await plays(A)));

  const f3 = await load(B);
  await post(f3, 1);
  await post(f3, 2);
  await post(f3, 1);
  assert.equal(await plays(B), 1, 'a pause and resume inside one load is still one play');

  console.log('PASS playsA=' + (await plays(A)) + ' playsB=' + (await plays(B)));
}).catch((e) => { console.error(e); process.exitCode = 1; });
