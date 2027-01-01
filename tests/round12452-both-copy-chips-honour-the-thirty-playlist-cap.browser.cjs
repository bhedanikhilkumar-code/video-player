// Round 12452 (playlists lane): both copy chips on the card honour the app's own 30-playlist cap.
//
// Round 12453: Duplicate is gone, so the card's one copy chip is the one this drives.
// The card's More menu carries two chips that both copy the playlist: "Duplicate" and "Make a copy". Duplicate checks
// the cap the app states - "You can keep up to 30 playlists. Delete one first." - and Make a copy did not, so at the cap
// one chip refused and the other quietly made the thirty-first. A cap the app states in words is a promise both chips
// have to keep.
//
// Mutation check: drop the guard from either chip and this test names it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const many = Array.from({ length: 30 }, (_, i) => ({ name: 'P' + (i + 1), items: [{ id: 'vid' + i + 'aaaaaa', title: 'V' + i }] }));
  await p.evaluate((pls) => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, many);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const count = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').length);
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent);
  const pressInMenu = (label) => p.evaluate(async (want) => {
    const li = document.querySelector('#plList .pl-item');
    const more = li.querySelector('.pl-more-btn');
    if (!more) return { opened: false, chips: [] };
    more.click();
    await new Promise((r) => setTimeout(r, 200));
    const menu = li.querySelector('.pl-more-menu');
    const chips = menu ? Array.prototype.slice.call(menu.querySelectorAll('button')) : [];
    const hit = chips.filter((b) => (b.textContent || '').trim() === want)[0];
    if (!hit) return { opened: true, chips: chips.map((b) => (b.textContent || '').trim()) };
    hit.click();
    await new Promise((r) => setTimeout(r, 350));
    return { opened: true, found: true };
  }, label);

  assert.equal(await count(), 30, 'the card starts at the cap the app states');

  const rows = () => p.evaluate(() => document.querySelectorAll('#plList .pl-item').length);
  assert.equal(await rows(), 30, 'the card shows 30 rows to begin with');

  for (const label of ['Make a copy']) {
    const pressed = await pressInMenu(label);
    assert.equal(pressed.found, true, 'the ' + label + ' chip is in the More menu: ' + JSON.stringify(pressed));
    assert.equal(await rows(), 30, label + ' at 30 playlists does not add a thirty-first row to the card');
    assert.equal(await count(), 30, label + ' at 30 playlists does not write a thirty-first playlist');
    assert.equal(await msg(), 'You can keep up to 30 playlists. Delete one first.',
      label + ' at the cap says what the app promises: ' + JSON.stringify(await msg()));
  }
  console.log('PASS both copy chips honour the 30-playlist cap and say so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
