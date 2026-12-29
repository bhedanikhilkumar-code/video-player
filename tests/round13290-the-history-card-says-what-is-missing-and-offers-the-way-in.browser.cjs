// Round 13290 (queue lane, UI): the history card's empty state was one flat sentence with no way forward - "Videos you play
// will show up here." - while the queue's own empty state already offers two ways in. This gives history the same kind of
// state: the sentence, framed, and the one action that fixes it (Paste a link, which is the app's own words for it and
// already translated), focused on the link box. The action appears only when the history is truly empty, never when a
// filter is hiding rows, because then the fix is the filter, not a new link.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (hist) => p.evaluate((h) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h }));
  }, hist);
  const state = () => p.evaluate(() => {
    const list = document.getElementById('histList');
    const box = list.querySelector('.lib-empty');
    const acts = list.querySelector('.lib-empty-acts');
    const btn = acts ? acts.querySelector('button') : null;
    return { kids: list.children.length, box: !!box, text: box ? (box.textContent || '').trim().slice(0, 80) : '',
      acts: !!acts, button: btn ? (btn.textContent || '').trim() : null,
      active: (document.activeElement || {}).id || null };
  });
  await seed([]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const before = await state();
  console.log('READING empty: ' + JSON.stringify(before));
  assert.ok(before.box, 'the empty history carries its state: ' + JSON.stringify(before));
  assert.ok(before.acts, 'and offers the one action that fixes it: ' + JSON.stringify(before));
  assert.equal(before.button, 'Paste a link', 'the action is named in the app\'s own words: ' + JSON.stringify(before.button));
  await p.click('#histList .lib-empty-acts button');
  await p.waitForTimeout(600);
  const after = await state();
  console.log('READING after-the-chip: ' + JSON.stringify(after));
  assert.equal(after.active, 'linkInput', 'the action puts the cursor where the fix happens: ' + JSON.stringify(after.active));

  // A history with rows has no empty state at all, and no action chip.
  await seed([{ id: 'aaaaaaaaaaa', title: 'One', ts: Date.now(), t: 0, dur: 60, done: false }]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const full = await state();
  console.log('READING one-row: ' + JSON.stringify(full));
  assert.ok(!full.acts, 'a history with rows shows rows, not an empty state: ' + JSON.stringify(full));
});
