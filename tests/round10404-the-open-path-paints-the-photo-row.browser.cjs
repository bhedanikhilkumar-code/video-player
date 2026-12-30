// Round 10404: the photo-note row is right as soon as the video opens, not 1.5 seconds later.
//
// The browser half of round 10403, which landed the open-path paint with a source-shape guard. This measures what a person
// sees: a video that has a photo note, opened on a page that has just loaded, and the row read inside the window.
//
// The 1500 ms net is silenced for this page so the read measures the open paint alone. Without that the guard's red would
// depend on where the interval is in its cycle when the video opens - round 10402 measured exactly that failure, a guard that
// passed with the fix removed because the net fired inside the window and painted the row itself.
//
// One open, not a switch: switching videos inside this harness needs a real playback that a blocked YouTube frame does not
// give (measured - a second queue row click leaves the first video's note in the box), so the guard reads the paint that the
// open itself causes. On the base bundle that paint does not happen at all, so the row still says "Add a photo note" about a
// video that has one.
const assert = require('node:assert/strict');
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((png) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-vphotos.v1', JSON.stringify({ vid00000001: { d: png, t: 1700000000000 } }));
  }, PNG);
  // silence the 1500 ms net before the page runs, then reload so the page boots with it silenced
  await p.addInitScript(() => {
    const realSetInterval = window.setInterval;
    window.setInterval = function (fn, ms) {
      if (ms === 1500 && String(fn).indexOf('paint298p') >= 0) return 0;
      return realSetInterval.apply(this, arguments);
    };
  });
  await boot();
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.waitForTimeout(600);
  const beforeOpen = await p.evaluate(() => (document.getElementById('vphotoRow298') || {}).textContent.replace(/\s+/g, ' ').slice(0, 60));
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(600);
  const afterOpen = await p.evaluate(() => {
    const r = document.getElementById('vphotoRow298');
    const view = [...r.querySelectorAll('button')].find((b) => /View the photo note/.test(b.textContent));
    return { text: r.textContent.replace(/\s+/g, ' ').slice(0, 90), viewShown: view ? !view.hidden : 'missing' };
  });
  assert.ok(afterOpen.text.indexOf('Replace the photo note') >= 0,
    'the row knows the video has a photo as soon as it opens, not 1.5 s later: ' + JSON.stringify(afterOpen.text) + ' (before the open it read ' + JSON.stringify(beforeOpen) + ')');
  assert.equal(afterOpen.viewShown, true, 'the view button is shown with the photo that is there: ' + JSON.stringify(afterOpen.viewShown));

  assert.deepEqual(errors, []);
  console.log('PASS the photo-note row is right as soon as the video opens');
}).catch(e => { console.error(e); process.exitCode = 1; });
