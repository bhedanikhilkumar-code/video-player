// The Library search builder counted the saved lists as they are stored, so with Hide shorts on
// it said "Saved-video matches: 3" beside a library that then showed 2. The count now follows
// what the page would draw: the list views with their chips, the queue rows its Filter box is
// not hiding, one entry per matching playlist row, and the archived videos.
// Round 5637.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const openLibrary = () => p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  const seed = () => p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, dur) => ({ id, title: t, dur: dur || 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('qqqqqqqqqq1', 'Queue jazz night')],
      later: [mk('llllllllll1', 'Later piano talk')],
      favs: [mk('ffffffffff1', 'Fav short jazz clip', 30), mk('ffffffffff2', 'Fav long jazz set', 900)],
      hist: [],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const builder = async (words) => {
    /* Round 17377 (w2): the builder's words box is built when the section opens, so reading it in the same evaluate that
       opened it found null and the guard died with "Cannot set properties of null" - the guard's own flow, not the app. */
    await p.evaluate(() => { const c = document.getElementById('searchBuilder487'); if (c && !c.open) c.open = true; });
    await p.waitForSelector('#sbWords487', { state: 'attached', timeout: 20000 });
    return p.evaluate((w) => {
    const box = document.getElementById('sbWords487');
    box.value = w;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    return new Promise((r) => setTimeout(() => r({
      status: document.querySelector('#searchBuilder487 p.hint[role="status"]').textContent.trim(),
      preview: [...document.querySelectorAll('#searchBuilder487 .sb-preview487 li')].map((li) => li.textContent.trim()),
    }), 500));
  }, words);
  };
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const visibleFavs = () => p.evaluate(() => [...document.querySelectorAll('#favList li')]
    .filter((li) => li.checkVisibility() && !li.classList.contains('lib-empty'))
    .map((li) => (li.querySelector('.lib-open') || li).textContent.trim().slice(0, 24)));

  await seed();
  await boot();
  await openLibrary();
  await p.waitForTimeout(600);

  // No filter in the way: everything the word matches is counted, and the old label is gone.
  let b = await builder('jazz');
  assert.equal(b.status, 'Matches: 3', 'no filters means all three matches (' + b.status + ')');
  assert.equal(b.preview.length, 3, 'the preview lists all three (' + JSON.stringify(b.preview) + ')');
  assert.ok(!/Saved-video/.test(b.status), 'the label says rows now (' + b.status + ')');

  // Hide shorts on: the short clip cannot appear, so it is not counted, and the preview agrees.
  await p.evaluate(() => { const btn = document.getElementById('favShortsBtn'); if (btn) btn.click(); });
  await p.waitForTimeout(500);
  b = await builder('jazz');
  assert.equal(b.status, 'Matches: 2', 'Hide shorts drops the short clip from the count (' + b.status + ')');
  assert.ok(!b.preview.some((t) => /short/i.test(t)), 'the preview does not list a hidden row (' + JSON.stringify(b.preview) + ')');
  await p.evaluate(() => document.getElementById('sbApply487').click());
  await p.waitForTimeout(800);
  // The library summary keeps its own wording: "of 3" says a match is there but a chip hides it,
  // which is the useful thing to hear once the search is on. The builder counts the rows it will
  // draw, so the two agree on what appears (2) without either number contradicting the list.
    assert.match(await msg(), /^Showing 2 of 3 (?:matching rows|videos)\.? · Queue 1 · Favourites 1/, 'applying shows the two the builder promised (' + await msg() + ')');
  assert.deepEqual(await visibleFavs(), ['Fav long jazz set'], 'and the one visible favourite is the long one (' + JSON.stringify(await visibleFavs()) + ')');

  // The queue's own Filter box hides a row too, and the builder used to count it anyway.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(500);
  await p.evaluate(() => { const btn = document.getElementById('favShortsBtn'); if (btn) btn.click(); });
  await p.waitForTimeout(400);
  await p.fill('#qFilter297', 'piano');
  await p.evaluate(() => { if (typeof window.__qfFilterRefresh297 === 'function') window.__qfFilterRefresh297(); });
  await p.waitForTimeout(600);
  b = await builder('jazz');
  assert.equal(b.status, 'Matches: 2', 'a queue row its Filter box hides is not counted (' + b.status + ')');
  assert.ok(!b.preview.some((t) => /Queue jazz/i.test(t)), 'the preview leaves the hidden queue row out (' + JSON.stringify(b.preview) + ')');

  // Clear the queue filter and the row counts again.
  await p.fill('#qFilter297', '');
  await p.evaluate(() => { if (typeof window.__qfFilterRefresh297 === 'function') window.__qfFilterRefresh297(); });
  await p.waitForTimeout(600);
  b = await builder('jazz');
  assert.equal(b.status, 'Matches: 3', 'clearing the queue filter brings the row back (' + b.status + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the builder count follows the list and queue filters');
});
