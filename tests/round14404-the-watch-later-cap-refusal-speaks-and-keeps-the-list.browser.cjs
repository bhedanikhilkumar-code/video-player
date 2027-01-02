// Round 14404 (w11): Watch later at its 50 cap refuses the add in words, and the list is still 50.
//
// The cap sentence lives in the table and the add path speaks it, so the whole promise here is a refusal that reads as a
// refusal: the video is not added, the store still holds the 50 that were there, and the sentence names the cap and what
// to do about it. The sharp failure this guards is the family this lane keeps finding - a path that cannot act and says
// it did. Remove the refusal branch and the toast would read like a save while the store stayed at 50, or the store
// would quietly grow past its own cap; both are red here.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const LINK = 'https://www.youtube.com/watch?v=vid99999999';
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Cap probe', author_name: 'Probe' })
  }));
  await boot();
  const rows = [];
  for (let i = 0; i < 50; i++) rows.push({ id: 'vid' + String(20000000 + i), title: 'L' + i });
  await p.evaluate((L) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: L, hist: [] }));
  }, rows);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(400);
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  const play = require('./play-link.cjs');
  await play.playLink(p);
  await p.waitForTimeout(500);
  // Every sentence the app shows in the next few seconds, in order, so the assertion is about what a person reads.
  await p.evaluate(() => {
    window.__said = [];
    const el = document.querySelector('#vpToast');
    let last = '';
    setInterval(() => {
      const now = el ? (el.innerText || '').replace(/\s+/g, ' ').trim() : '';
      if (now && now !== last) window.__said.push(now);
      if (!now) last = '';
      else last = now;
    }, 40);
  });
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.length);
  assert.equal(before, 50, 'the profile starts with Watch later at its 50 cap');
  await p.click('#laterBtn', { force: true });
  await p.waitForTimeout(2500);
  const after = await p.evaluate(() => {
    const L = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later;
    return { n: L.length, has: L.some((x) => x.id === 'vid99999999') };
  });
  const said = await p.evaluate(() => window.__said);
  assert.equal(after.has, false, 'the video at the cap is not added to the store');
  assert.equal(after.n, 50, 'the list is still the 50 rows it started with');
  assert.ok(said.some((s) => /full/i.test(s) && /50/.test(s)),
    'the refusal names the cap in words a person can read, got: ' + JSON.stringify(said));
  assert.ok(!said.some((s) => /^Saved to Watch later/i.test(s)),
    'no sentence claims the save that did not happen, got: ' + JSON.stringify(said));
});
