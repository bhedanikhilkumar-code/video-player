// Run: node tests/round9823-an-empty-playlists-controls-say-why-nothing-happens.browser.cjs
// Round 12443 re-point: the answer moved to the toast
// Round 9823 (playlists lane): a playlist can be emptied (remove its last video), and then Play, the cover, Shuffle play
// and Play unwatched all returned without a word - four controls that answer a press with nothing at all. They say the
// card's own sentence for an empty playlist now, in its status line.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Empty', items: [] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent);
  const queue = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []);
  const press = (label) => p.evaluate(async (want) => {
    const li = document.querySelector('#plList .pl-item');
    const chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    const hit = chips.filter((b) => (b.textContent || '').trim() === want)[0];
    if (!hit) return { found: false, chips: chips.map((b) => (b.textContent || '').trim()) };
    hit.click();
    await new Promise((r) => setTimeout(r, 350));
    return { found: true };
  }, label);
  const cover = () => p.evaluate(async () => {
    const c = document.querySelector('#plList .pl-item .pl-cover');
    return { present: !!c };
  });

  assert.equal(await msg(), 'Add videos to the queue, give it a name, and save it.', 'the card starts on its own hint');
  assert.deepEqual(await queue(), [], 'and the queue is empty to begin with');

  for (const label of ['Play', 'Shuffle play', 'Play unwatched']) {
    const pressed = await press(label);
    assert.equal(pressed.found, true, 'the ' + label + ' chip is on the card: ' + JSON.stringify(pressed.chips));
    assert.equal(await msg(), 'No videos in this playlist yet.',
      label + ' on an empty playlist says why nothing happened: ' + JSON.stringify(await msg()));
    assert.deepEqual(await queue(), [], label + ' did not put anything in the queue');
  }

  // a playlist with a video is untouched by the guard: Play still plays it
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'One', items: [{ id: 'aaaaaaaaaa1', title: 'One' }] }]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await press('Play');
  assert.deepEqual(await queue(), [{ id: 'aaaaaaaaaa1', title: 'One' }], 'a playlist with a video still plays it');
  // Round 12443 (playlists lane): Play replaces the queue and offers Undo, so the toast is the answer and the card
  // line must not repeat it - the card's own rule, and the double round 11232 refuses. Round 12414 moved this answer
  // into the Undo toast, and this guard still demanded the card line say it, so it was red for the app doing the right
  // thing. It reads the toast now, and reads the card line to prove the sentence is not said twice.
  const said = await p.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
  assert.match(String(said), /Playing the playlist: One/, 'the toast that carries the Undo says what it did: ' + JSON.stringify(said));
  assert.doesNotMatch(String(await msg()), /^Playing /, 'and the card line does not say it a second time: ' + JSON.stringify(await msg()));
  console.log('PASS an empty playlist\'s controls say why nothing happens');
}).catch((e) => { console.error(e); process.exitCode = 1; });
