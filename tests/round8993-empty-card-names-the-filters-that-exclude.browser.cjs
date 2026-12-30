// Round 8993: with more than one filter on, the empty card said "No saved videos match these filters." and
// named none of them, so finding the chip that mattered meant turning four off one at a time to watch the
// list come back. The card now names the filters that are actually excluding rows - worked out by lifting
// each one in turn and seeing whether rows return - and leaves out a filter that excludes nothing even
// while it is on. One filter keeps the sentence it has always had.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (favs, prefs) => p.evaluate(([f, pr]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en' }, pr)));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [], favs: f }));
  }, [favs, prefs]);
  const card = async () => (await p.locator('#favList').textContent()).trim();

  // Three long videos, none rated: Only rated is what empties this list, Hide shorts excludes nothing.
  await seed([
    { id: 'dQw4w9WgXcQ', title: 'Long one', dur: 900, ts: 1 },
    { id: 'dQw4w9WgXc2', title: 'Long two', dur: 900, ts: 2 },
    { id: 'dQw4w9WgXc3', title: 'Long three', dur: 900, ts: 3 }
  ], { favRated: true, favHideShorts: true });
  await boot();
  let t = await card();
  assert.match(t, /Only rated/, 'the card names the chip that is excluding rows (' + t + ')');
  assert.doesNotMatch(t, /Hide shorts/, 'and leaves out a chip that excludes nothing (' + t + ')');

  // One short, unrated favourite: each filter alone empties the list, so both are named.
  await seed([{ id: 'dQw4w9WgXc4', title: 'Short unrated', dur: 30, ts: 1 }], { favRated: true, favHideShorts: true });
  await boot();
  t = await card();
  assert.match(t, /Only rated/, 'both filters exclude here (' + t + ')');
  assert.match(t, /Hide shorts/, 'so both are named (' + t + ')');

  // One filter keeps the sentence it has always had.
  await seed([{ id: 'dQw4w9WgXc5', title: 'Long unrated', dur: 900, ts: 1 }], { favRated: true });
  await boot();
  t = await card();
  assert.equal(t, 'No favourite has a star rating yet. Turn the filter off to see the full list.', 'one filter still names itself (' + t + ')');
  console.log('PASS the empty card names the filters that are actually excluding rows');
}).catch((e) => { console.error(e); process.exitCode = 1; });
