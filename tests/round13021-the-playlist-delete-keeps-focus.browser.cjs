// Round NNNNN (w19): deleting a playlist with the keyboard keeps focus in the card - the next row's More actions, or the
// playlist name field when the card is empty.
//
// A playlist row carries its actions behind a "More actions" menu, and Delete sits at the bottom of it. Deleting removes the
// row, the menu and the control that opened it, and left no focus home: a keyboard user landed on the page body. Focus goes
// to the next playlist's More actions chip - the control that got them there - and to the name field once the card is empty,
// which is where a new playlist would be typed.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (names) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(names.map((n, i) => ({ name: n, items: [{ id: 'pldel0000' + (i + 1), title: 'v' + i }] }))));
  };
  const read = () => p.evaluate(() => {
    const a = document.activeElement;
    return { rows: document.querySelectorAll('#plList .pl-item').length, store: JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((x) => x.name), tag: a ? a.tagName : 'none', id: a ? a.id : '', label: a ? (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30) : '' };
  });
  const deleteFirst = async () => {
    const more = await p.$('#plList .pl-item .pl-more-btn');
    assert.ok(more, 'the first playlist row carries a More actions chip');
    await more.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    const del = await p.$('[role="menu"] button[aria-label^="Delete:"]');
    assert.ok(del, 'the menu carries a Delete item');
    await del.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(500);
    const ok = await p.evaluate(() => {
      const d = document.querySelector('dialog[open], [role="dialog"]:not([hidden]), .vp-confirm:not([hidden])');
      if (!d) return false;
      const b = [...d.querySelectorAll('button')].find((x) => /^(Delete|हटाएं|કાઢી)/i.test((x.getAttribute('aria-label') || x.textContent || '').trim()));
      if (!b) return false;
      b.focus();
      return true;
    });
    assert.ok(ok, 'the confirm dialog asks first');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
  };

  await p.evaluate(seed, ['First list', 'Second list']);
  await boot();
  await p.waitForTimeout(1200);
  await deleteFirst();
  const first = await read();
  assert.deepEqual(first.store, ['Second list'], 'the first playlist is gone: ' + JSON.stringify(first));
  assert.match(first.label, /More actions/, 'focus lands on the next playlist\'s More actions chip, not on the body: ' + JSON.stringify(first));

  await deleteFirst();
  const last = await read();
  assert.deepEqual(last.store, [], 'the card is empty: ' + JSON.stringify(last));
  assert.equal(last.id, 'plName', 'with no row left, focus lands on the playlist name field: ' + JSON.stringify(last));
  console.log('PASS deleting a playlist keeps focus in the card');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
