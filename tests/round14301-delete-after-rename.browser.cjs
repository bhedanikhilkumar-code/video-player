// Round 14301 (w11): a playlist deleted after a rename is gone from the store, not just from the card.
//
// Rename "Alpha" to "Gamma", then delete it: the card said "Playlist deleted: Gamma" and offered Undo, the row went away, and
// the playlist was back in the store a moment later - and after a reload. The rename marks the new name as this tab's own
// fresh write (round 14227), and the merge that protects that mark read the delete as a store copy this tab had not caught up
// with, so it put the playlist back.
//
// This runs the whole flow in a fresh profile and reads the store, so it fails on the sentence and on the bytes.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qqqqqqqqqq3', title: 'Q' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Alpha', items: [{ id: 'aaaaaaaaaa1', title: 'A' }] },
      { name: 'Beta', items: [{ id: 'bbbbbbbbbb2', title: 'B' }] }
    ]));
  });
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((x) => x.name));
  const toast = () => p.evaluate(() => {
    const t = document.querySelector('#vpToast');
    return t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '';
  });
  const menu = async () => {
    const m = await p.$('#plList .pl-item .pl-more-btn');
    assert.ok(m, 'the first playlist row carries a More actions chip');
    await m.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(350);
  };
  const pick = async (prefix) => {
    const el = await p.$(`[role="menu"] button[aria-label^="${prefix}"]`);
    assert.ok(el, 'the menu carries ' + prefix);
    await el.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(350);
  };
  const answer = async (value) => {
    const ok = await p.evaluate((v) => {
      const d = document.querySelector('dialog[open], [role="dialog"]:not([hidden]), .vp-confirm:not([hidden])');
      if (!d) return false;
      const inp = d.querySelector('input');
      if (inp) { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); }
      const b = [...d.querySelectorAll('button')].find((x) => /^(Save|OK|Ok|Done|Delete)/i.test((x.getAttribute('aria-label') || x.textContent || '').trim()));
      if (!b) return false;
      b.focus();
      return true;
    }, value);
    assert.ok(ok, 'the dialog asks for ' + (value || 'confirmation'));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
  };

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(500);
  assert.deepEqual(await store(), ['Alpha', 'Beta'], 'the profile starts with the two playlists');

  await menu();
  await pick('Rename');
  await answer('Gamma');
  assert.deepEqual(await store(), ['Gamma', 'Beta'], 'the rename landed');

  await menu();
  await pick('Delete');
  await answer('');
  await p.waitForTimeout(1500);

  const said = await toast();
  assert.match(said, /Playlist deleted: Gamma/, 'the card says the playlist was deleted: ' + said);
  assert.deepEqual(await store(), ['Beta'], 'and the store really lost it, not just the card');

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  assert.deepEqual(await store(), ['Beta'], 'and it is still gone after a reload');

  console.log('PASS a playlist deleted after a rename is gone from the store, and stays gone');
});
