// The ninth pin was refused with "Up to 8 pinned actions." and nothing else: the toast stated a limit
// without saying this pin had not happened or what to do, and the live region was never written, so a
// screen reader user heard nothing and the region still said "Pinned - <the last row that worked>" while
// the highlight sat on a different row. A refusal now says it refused, and says what to do.
// Round 8410.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.removeItem('vp-pal-pins.v1'); });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.locator('#palBtn').click();
  await p.locator('#vpPalIn').waitFor({ state: 'visible' });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => {
    const items = [...document.querySelectorAll('#vpPalList .vp-pal-item')];
    const i = items.findIndex((d) => d.classList.contains('is-act'));
    return {
      store: JSON.parse(localStorage.getItem('vp-pal-pins.v1') || '[]'),
      actLabel: i >= 0 ? (items[i].getAttribute('aria-label') || '').replace(/[☆📌]/g, '').replace(/ - Pinned$/, '').trim() : null,
      live: (document.getElementById('vpPalLive') || {}).textContent || '',
      toast: (document.getElementById('vpToast') || {}).textContent || '',
    };
  });
  const clearToast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });

  // Fill the eight slots: pin, then step to the next row.
  for (let i = 0; i < 8; i++) {
    await p.keyboard.press('Shift+Enter');
    await p.waitForTimeout(200);
    await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(130);
  }
  const full = await state();
  assert.equal(full.store.length, 8, 'eight pins are held (' + full.store.length + ')');

  // The ninth is refused, and says so - in the toast and in the live region.
  await clearToast();
  const before = await state();
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(450);
  const refused = await state();
  assert.equal(refused.store.length, 8, 'the ninth pin is not added (' + refused.store.length + ')');
  assert.notEqual(refused.live, before.live, 'the live region is written on the refusal (' + JSON.stringify(refused.live) + ')');
  assert.match(refused.live, /Pin not added/, 'and it says the pin did not happen (' + refused.live + ')');
  assert.match(refused.live, /\b8\b/, 'it names the limit (' + refused.live + ')');
  assert.match(refused.live, /Unpin one/, 'and what to do about it (' + refused.live + ')');
  assert.ok(refused.live.indexOf(refused.actLabel) >= 0, 'and names the row it refused (' + refused.actLabel + ' vs ' + refused.live + ')');
  assert.match(refused.toast, /Pin not added/, 'the toast says the same (' + refused.toast + ')');

  // Making room lets the same row in, and the live region says so.
  await p.keyboard.press('Shift+Enter'); // unpin the highlighted row (it is pinned? no - it was refused) 
  await p.waitForTimeout(300);
  const stillRefused = await state();
  assert.equal(stillRefused.store.length, 8, 'the refusal did not pin anything (' + stillRefused.store.length + ')');

  // Unpin one from the Pinned group, then pin the row that was refused.
  await p.keyboard.press('Home');
  await p.waitForTimeout(200);
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(300);
  const room = await state();
  assert.equal(room.store.length, 7, 'unpinning one leaves room (' + room.store.length + ')');
  assert.match(room.live, /Pin removed/, 'and says the pin came off (' + room.live + ')');
  await p.keyboard.press('End');
  await p.waitForTimeout(200);
  await clearToast();
  await p.keyboard.press('Shift+Enter');
  await p.waitForTimeout(400);
  const accepted = await state();
  assert.equal(accepted.store.length, 8, 'the row goes in once there is room (' + accepted.store.length + ')');
  assert.match(accepted.live, /^Pinned - /, 'and the live region says it was pinned (' + accepted.live + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the ninth pin says it was refused, in the toast and the live region, and says what to do');
}).catch((e) => { console.error(e); process.exitCode = 1; });
