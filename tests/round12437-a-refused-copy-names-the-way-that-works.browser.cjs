// Round 12437: a refused copy names the way that still works.
//
// The app copies lists, links and times to the clipboard from fifty-one places, and a browser that refuses the clipboard - a
// denied permission, a page that is not allowed to use it - answers "Could not copy. Try again." Trying again cannot work
// while the permission stays denied, and the app already carries the cure in nine other places: select the text and copy it
// by hand.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('NotAllowedError')) }, configurable: true }); } catch (e) {}
    try { document.execCommand = () => false; } catch (e) {}
    window.__seen = [];
    const start = () => {
      const t = document.getElementById('vpToast');
      if (!t) { setTimeout(start, 30); return; }
      new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 240)); }).observe(t, { childList: true, subtree: true, characterData: true });
    };
    document.addEventListener('DOMContentLoaded', start);
    start();
  });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], favs: [], hist: [], later: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1500);
  const armed = await p.evaluate(() => { const b = document.getElementById('copyQueueBtn'); if (!b) return 'no copy chip'; b.click(); return 'clicked'; });
  assert.equal(armed, 'clicked', 'the queue copy chip is on the page: ' + String(armed));
  await p.waitForTimeout(1200);
  const seen = await p.evaluate(() => { const t = document.getElementById('vpToast'); return window.__seen.concat(t && t.textContent ? [t.textContent.trim().slice(0, 240)] : []); });
  const said = seen.join(' | ');
  assert.ok(said.indexOf('Could not copy') >= 0, 'the refusal is said at all: ' + JSON.stringify(seen.slice(0, 4)));
  assert.ok(said.indexOf('by hand') >= 0, 'the refusal names the way that still works: ' + JSON.stringify(seen.slice(0, 4)));
  assert.deepEqual(errors, []);
  console.log('Round 12437: a refused copy says to select the text and copy it by hand');
}).catch(e => { console.error(e); process.exitCode = 1; });
