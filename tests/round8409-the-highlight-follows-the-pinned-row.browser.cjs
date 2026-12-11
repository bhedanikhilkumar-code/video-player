// Pinning with Shift+Enter lifted the row into the Pinned group at the top while the highlight stayed on
// the same index, so it landed on whichever row slid under it: the second Shift+Enter pinned a different
// command than the one the person had just pinned, and the row they pinned could not be unpinned without
// hunting for it. The highlight now follows the row the person acted on.
// Round 8409.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.locator('#palBtn').click();
  await p.locator('#vpPalIn').waitFor({ state: 'visible' });
  await p.waitForTimeout(300);

  const snap = () => p.evaluate(() => {
    const items = [...document.querySelectorAll('#vpPalList .vp-pal-item')];
    const i = items.findIndex((d) => d.classList.contains('is-act'));
    const clean = (d) => (d.getAttribute('aria-label') || '').replace(/[☆📌]/g, '').replace(/ - Pinned$/, '').trim();
    return {
      act: i,
      actLabel: i >= 0 ? clean(items[i]) : null,
      actPinned: i >= 0 && /Pinned$/.test(items[i].getAttribute('aria-label') || ''),
      first: items.length ? clean(items[0]) : null,
      firstPinned: items.length ? /Pinned$/.test(items[0].getAttribute('aria-label') || '') : false,
      live: (document.getElementById('vpPalLive') || {}).textContent || '',
      store: JSON.parse(localStorage.getItem('vp-pal-pins.v1') || '[]'),
      desc: document.getElementById('vpPalIn').getAttribute('aria-activedescendant'),
      descLabel: (() => {
        const d = document.getElementById(document.getElementById('vpPalIn').getAttribute('aria-activedescendant') || '');
        return d ? clean(d) : null;
      })(),
    };
  });

  // Walk down three rows, then pin the one the highlight is on.
  for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(120); }
  const before = await snap();
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(400);
  const pinned = await snap();

  assert.equal(pinned.store.length, 1, 'the row was pinned (' + JSON.stringify(pinned.store) + ')');
  assert.equal(pinned.actLabel, before.actLabel, 'the highlight stays on the row that was pinned (' + before.actLabel + ' -> ' + pinned.actLabel + ')');
  assert.equal(pinned.descLabel, before.actLabel, 'and aria-activedescendant points at that same row (' + pinned.descLabel + ')');
  assert.equal(pinned.first, before.actLabel, 'which is now the first row (' + pinned.first + ')');
  assert.ok(pinned.firstPinned, 'in the Pinned group (' + pinned.firstPinned + ')');
  assert.match(pinned.live, new RegExp('Pinned - ' + before.actLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'and the live region names the same row (' + pinned.live + ')');

  // The second press unpins that same row instead of pinning its neighbour.
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(400);
  const unpinned = await snap();
  assert.deepEqual(unpinned.store, [], 'the second press unpins the row it just pinned (' + JSON.stringify(unpinned.store) + ')');
  assert.equal(unpinned.actLabel, before.actLabel, 'and the highlight is still on it (' + unpinned.actLabel + ')');
  assert.match(unpinned.live, /Pin removed/, 'the live region says the pin came off (' + unpinned.live + ')');

  // Pinning a different row puts the highlight on that row, not on its neighbour.
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(150);
  const target = await snap();
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(400);
  const second = await snap();
  assert.equal(second.store.length, 1, 'one row pinned (' + JSON.stringify(second.store) + ')');
  assert.equal(second.actLabel, target.actLabel, 'the highlight followed the row that was pinned (' + target.actLabel + ' -> ' + second.actLabel + ')');
  assert.equal(second.first, target.actLabel, 'and that row is the one at the top (' + second.first + ')');
  assert.ok(second.firstPinned, 'in the Pinned group (' + second.firstPinned + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the highlight follows the row that was pinned or unpinned');
}).catch((e) => { console.error(e); process.exitCode = 1; });
