// Round 13338 (playlists lane, UI): the playlists card's empty state is an icon and a sentence that already names the fix -
// "No saved playlists yet. Fill the queue, type a name above and tap Save." - and nothing to do it with. This gives it the
// one action that starts it: a chip carrying the name box's own words, "Playlist name", which puts the cursor in that box.
// The action appears only when there is no playlist at all - with one saved the card has rows, and when the find box hides
// every row the card says so in its own line above the list and the fix there is the box.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (pls) => p.evaluate((list) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(list));
  }, pls);
  const state = () => p.evaluate(() => {
    const list = document.getElementById('plList');
    const box = list.querySelector('.lib-empty');
    const acts = list.querySelector('.lib-empty-acts');
    const btn = acts ? acts.querySelector('button') : null;
    return { kids: list.children.length, box: !!box, text: box ? (box.textContent || '').trim().slice(0, 90) : '',
      acts: !!acts, button: btn ? (btn.textContent || '').trim() : null,
      active: (document.activeElement || {}).id || null };
  });
  await seed([]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const before = await state();
  console.log('READING empty: ' + JSON.stringify(before));
  assert.ok(before.box, 'the empty playlists card carries its state: ' + JSON.stringify(before));
  assert.ok(before.acts, 'and offers the one action that starts it: ' + JSON.stringify(before));
  assert.equal(before.button, 'Playlist name', 'the action is named in the app\'s own words: ' + JSON.stringify(before.button));
  await p.click('#plList .lib-empty-acts button');
  await p.waitForTimeout(600);
  const after = await state();
  console.log('READING after-the-chip: ' + JSON.stringify(after));
  assert.equal(after.active, 'plName', 'the action puts the cursor where the fix happens: ' + JSON.stringify(after.active));

  // A saved playlist gives the card a row, so there is no empty state and no action chip.
  await seed([{ name: 'Study', items: [] }]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const full = await state();
  console.log('READING one-playlist: ' + JSON.stringify(full));
  assert.ok(!full.acts, 'a card with a playlist shows rows, not an empty state: ' + JSON.stringify(full));
});
