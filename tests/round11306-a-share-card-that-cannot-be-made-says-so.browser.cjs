// Round 11306: a share card that cannot be made says what to do instead.
//
// All five share-card paths answer a canvas that produces no picture with "Could not make the share card." - true, and a
// dead end. The picture is made on this device and the failure is not something a second tap fixes: a browser that refuses
// to save a canvas of this size, or a canvas holding a picture from another origin, fails the same way every time. The card
// now says so and names the step that still works, sharing the link.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 160)); }).observe(t, { childList: true, subtree: true, characterData: true });
    // A canvas that produces no picture, which is what a browser that refuses this card leaves behind.
    HTMLCanvasElement.prototype.toBlob = function (cb) { setTimeout(function () { cb(null); }, 0); };
  });
  const clicked = await p.evaluate(() => { const b = document.getElementById('vidCardBtn298'); if (!b) return 'no button'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the video card button is on the page');
  await p.waitForTimeout(1500);
  const seen = await p.evaluate(() => window.__seen.slice(-4));
  const said = seen.join(' | ');
  assert.ok(seen.some((s) => s.indexOf('Could not make the share card') >= 0), 'the failure is said at all: ' + JSON.stringify(seen));
  assert.ok(said.indexOf('Share the link instead') >= 0, 'the card says what still works instead of only that it failed: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('Round 11306: a share card that cannot be made says to share the link instead');
}).catch(e => { console.error(e); process.exitCode = 1; });
