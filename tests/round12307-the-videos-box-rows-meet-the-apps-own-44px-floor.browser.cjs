// Run: node tests/round12307-the-videos-box-rows-meet-the-apps-own-44px-floor.browser.cjs
//
// Round 12307 (playlists lane): the app's own floor for a finger is 44px - `.chip{min-height:44px}` for every chip, the
// calendar's day buttons got it under `@media (pointer:coarse)` with the note "the 44px floor belongs to the finger, not
// the width" (round 9117), and the playlist popover's close button is `min-width:44px;min-height:44px`. A playlist's
// Videos box breaks that floor: its open button - the largest and most used target in the row - is 34px tall, and the
// move and remove chips beside it are 31-33px wide. Measured at 390x844 with a coarse pointer.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [
      { id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /Show the videos in this playlist/.test(x.getAttribute('aria-label') || ''))[0];
    if (b) b.click();
  });
  await p.waitForTimeout(800);

  const measured = await p.evaluate(() => {
    const coarse = window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
    const row = document.querySelector('.plv-row');
    if (!row) return { error: 'no row' };
    const btns = Array.prototype.slice.call(row.querySelectorAll('button')).map(b => {
      const r = b.getBoundingClientRect();
      return { label: (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) };
    });
    return { coarse: coarse, btns: btns };
  });
  assert.ok(!measured.error, 'the Videos box opened: ' + JSON.stringify(measured));

  if (measured.coarse) {
    const small = measured.btns.filter(b => b.w < 44 || b.h < 44);
    assert.deepEqual(small, [], 'every control in a row meets the app own 44px floor on a finger: ' + JSON.stringify(measured.btns));
  }

  const before = await p.evaluate(() => document.querySelectorAll('.plv-row').length);
  await p.evaluate(() => { const row = document.querySelector('.plv-row'); const btns = row.querySelectorAll('button'); btns[btns.length - 1].click(); });
  let after = before;
  for (let i = 0; i < 30 && after === before; i++) { await p.waitForTimeout(100); after = await p.evaluate(() => document.querySelectorAll('.plv-row').length); }
  assert.equal(after, before - 1, 'the remove chip takes the row away (' + before + ' -> ' + after + ')');
  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  let back = after;
  for (let i = 0; i < 40 && back === after; i++) { await p.waitForTimeout(100); back = await p.evaluate(() => document.querySelectorAll('.plv-row').length); }
  assert.equal(back, before, 'and its Undo puts it back (' + after + ' -> ' + back + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Videos box row controls meet the app own 44px floor and still work');
}).catch(e => { console.error(e); process.exitCode = 1; });
