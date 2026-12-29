// A row with no stable key - one of your own videos - cannot be pinned and carries no pin glyph, but
// Shift+Enter is the documented pin shortcut and pressing it there did nothing at all: no toast, no word in
// the live region, nothing. The refusal says so now, in the same words in both places.
// The store this seeds is vp-library.v1 - not vp-lib.v1, which is the key an earlier probe guessed and read
// back as an empty group that looked exactly like a broken feature. History rows need an 11-character id or
// the library drops them at load.
// Round 8413.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.removeItem('vp-pal-pins.v1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'dQw4w9WgXcQ', title: 'Kitchen chemistry lesson', t: Date.now() }], favs: [], later: [], queue: [] }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  await p.locator('#palBtn').click();
  await p.locator('#vpPalIn').waitFor({ state: 'visible' });
  await p.waitForTimeout(300);

  const snap = () => p.evaluate(() => {
    const items = [...document.querySelectorAll('#vpPalList .vp-pal-item')];
    const i = items.findIndex((d) => d.classList.contains('is-act'));
    return {
      actText: i >= 0 ? (items[i].textContent || '').trim() : null,
      actHasPinGlyph: i >= 0 ? !!items[i].querySelector('.vp-pal-pin') : null,
      live: (document.getElementById('vpPalLive') || {}).textContent || '',
      toast: (document.getElementById('vpToast') || {}).textContent || '',
      store: JSON.parse(localStorage.getItem('vp-pal-pins.v1') || '[]'),
      groups: [...document.querySelectorAll('#vpPalList [role="group"]')].map((g) => g.getAttribute('aria-label')),
    };
  });
  const clearToast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });

  // The video row is first in the list when it matches, so the highlight is already on it.
  await p.fill('#vpPalIn', 'kitchen');
  await p.waitForTimeout(450);
  let s = await snap();
  assert.ok(s.groups.indexOf('Your videos') >= 0, 'the video row is in its own group (' + JSON.stringify(s.groups) + ')');
  assert.match(s.actText, /Kitchen chemistry lesson/, 'and the highlight is on it (' + s.actText + ')');
  assert.equal(s.actHasPinGlyph, false, 'it carries no pin glyph, because it cannot be pinned (' + s.actHasPinGlyph + ')');

  // Round 9085: leave a real, unrelated theme note on screen before refusing the pin.
  await p.keyboard.press('Escape');
  await p.keyboard.press('d');
  assert.match(await p.locator('#vpToast.show .vp-toast-text3391').textContent(), /^Theme:/);
  await p.keyboard.press('Control+k');
  await p.fill('#vpPalIn', 'kitchen');
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(450);
  s = await snap();
  assert.deepEqual(s.store, [], 'nothing is pinned (' + JSON.stringify(s.store) + ')');
  assert.match(s.live, /cannot be pinned/i, 'the live region says the row cannot be pinned (' + s.live + ')');
  assert.match(s.live, /Kitchen chemistry lesson/, 'and names the row it refused (' + s.live + ')');
  assert.match(s.toast, /cannot be pinned/i, 'the toast says the same (' + s.toast + ')');

  // A row that can be pinned still pins, and still says so.
  await p.fill('#vpPalIn', 'countdown timer');
  await p.waitForTimeout(400);
  await clearToast();
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(450);
  s = await snap();
  assert.equal(s.store.length, 1, 'a command row still pins (' + JSON.stringify(s.store) + ')');
  assert.match(s.live, /^Pinned - /, 'and the live region says it was pinned (' + s.live + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a row that cannot be pinned says so, and a row that can still pins');
}).catch((e) => { console.error(e); process.exitCode = 1; });
