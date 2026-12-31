// Round 11812 (tooling): a saved video with a duration the test controls.
//
// The moments card, the stall watch and the transport labels all need a library video - one with an id - because they read
// the duration from the player, not from a file. A file opened through #lpFile gives a local player with no id and the moments
// card refuses it ("This needs a saved video, not a file opened from this device"), so those paths could not be driven at all.
//
// tests/fake-saved-video.cjs answers the iframe embed route with a player that reports a chosen duration and honours seekTo.
// This guard proves the fixture itself, on the three things a test needs from it: the duration the app reads is the one the
// fixture reports, a seek anywhere in the video lands where it was asked (including the last second), and the moments card
// accepts this video as a saved one rather than refusing it as a device file.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(600);

  const dur = await p.evaluate(() => Number(document.getElementById('seek').max));
  assert.equal(dur, 100, 'the app reads the duration the fixture reports: ' + JSON.stringify(dur));

  await p.evaluate(() => { const s = document.getElementById('seek'); s.value = 99; s.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(900);
  const cur = await p.evaluate(() => Number(document.getElementById('seek').value));
  assert.equal(cur, 99, 'a seek to the last second lands there: ' + JSON.stringify(cur));

  await p.click('#markAddBtn');
  await p.waitForTimeout(900);
  const card = await p.evaluate(() => {
    const toast = (document.getElementById('vpToast') || {}).textContent || '';
    const asked = Array.from(document.querySelectorAll('input, textarea')).filter(i => i.offsetParent !== null && !i.id).length;
    return { asked: asked, refused: /saved video/i.test(toast), toast: toast };
  });
  assert.ok(!card.refused, 'the moments card accepts the fixture as a saved video: ' + JSON.stringify(card.toast));
  assert.ok(card.asked > 0, 'and asks for the moment name in a field the test can fill: ' + JSON.stringify(card));
  assert.deepEqual(errors, []);
  console.log('PASS a saved video with a duration a test controls');
}).catch(e => { console.error(e); process.exitCode = 1; });
