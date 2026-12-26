// Round 13347 (playlists lane, UI): the Watch later card's empty state is an icon and one sentence - "Nothing saved for later yet. Load
// a video and tap Watch later." - and nothing to do either half with. fillList already draws an action row from its
// emptyActions argument (the queue's own empty state has used it since it was written), so this guard measures that the
// Watch later card passes it, that the chip is the queue's own chip in the app's own words, that it lands the cursor in the
// link box, and that it is absent whenever the list is not truly empty - with a row, and with a search word hiding one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (saved) => p.evaluate((f) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: f, hist: [] }));
  }, saved);
  const state = () => p.evaluate(() => {
    const list = document.getElementById('laterList');
    const box = list.querySelector('.lib-empty');
    const acts = list.querySelector('.lib-empty-acts');
    const btn = acts ? acts.querySelector('button') : null;
    return { kids: list.children.length, box: !!box, text: box ? (box.textContent || '').trim().slice(0, 90) : '',
      acts: !!acts, button: btn ? (btn.textContent || '').trim() : null,
      active: (document.activeElement || {}).id || null };
  });
  const row = { id: 'aaaaaaaaaaa', title: 'One', ts: Date.now(), t: 0, dur: 60, done: false };

  await seed([]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const before = await state();
  console.log('READING empty: ' + JSON.stringify(before));
  assert.ok(before.box, 'the empty Watch later card carries its sentence: ' + JSON.stringify(before));
  assert.ok(before.acts, 'and offers the way in: ' + JSON.stringify(before));
  assert.equal(before.button, 'Paste a link', 'the action is the app\'s own chip, in its own words: ' + JSON.stringify(before.button));
  await p.click('#laterList .lib-empty-acts button');
  await p.waitForTimeout(900);
  const after = await state();
  console.log('READING after-the-chip: ' + JSON.stringify(after));
  assert.equal(after.active, 'linkInput', 'the action puts the cursor where the fix happens: ' + JSON.stringify(after.active));

  // One saved video: the card has a row, so there is no empty state and no chip.
  await seed([row]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const full = await state();
  console.log('READING one-saved: ' + JSON.stringify(full));
  assert.ok(!full.acts, 'a card with a saved video shows rows, not an empty state: ' + JSON.stringify(full));

  // One saved video and a search word that matches nothing: the word emptied the card, so neither sentence nor chip.
  await p.fill('#libSearch', 'zzzzzzzz');
  await p.waitForTimeout(700);
  const hidden = await state();
  console.log('READING search-hides-it: ' + JSON.stringify(hidden));
  assert.ok(!hidden.acts, 'a search word that hides the rows gets no link chip: ' + JSON.stringify(hidden));
});
