// Round 16600 (lane w27, library Watch later): a local file is not told to load a video first.
//
// Measured on 9790f7ee7 with a 12 second clip loaded through the file picker:
//
//   the player shows the clip, the "Watch later" chip is drawn and enabled
//   pressing it            "Load a video first, then save it for later." under the chip
//   the Watch later store  still empty, and the card still says "Load a video and tap Watch later."
//
// The app asks for a video that is already loaded. A local file stays on this device, so there is nothing to save for
// later, and the sentence should say that.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const input = await p.$('#lpFile');
  assert.equal(!!input, true, 'the file picker is there');
  await input.setInputFiles(require('node:path').join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForTimeout(2500);
  const playing = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo') || document.querySelector('video');
    return { dur: v ? v.duration : 0, shown: !!v };
  });
  console.log('the clip: ' + JSON.stringify(playing));
  assert.equal(playing.shown, true, 'a clip is loaded and shown: ' + JSON.stringify(playing));

  const clicked = await p.evaluate(() => { const b = document.getElementById('laterBtn'); if (!b) return false; b.click(); return true; });
  assert.equal(clicked, true, 'the Watch later chip is there to press');
  await p.waitForTimeout(1200);

  const after = await p.evaluate(() => {
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const drawn = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const m = document.getElementById('shareMsg');
    const later = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later) || [];
    return { msg: txt(m), drawn: drawn(m), laterCount: later.length };
  });
  console.log('after the press: ' + JSON.stringify(after));
  assert.equal(after.drawn, true, 'the message under the chip is drawn: ' + JSON.stringify(after.msg));
  assert.equal(/^Load a video first/.test(after.msg), false, 'the message does not ask for a video that is already loaded: ' + JSON.stringify(after.msg));
  assert.match(after.msg, /local file/i, 'it names the reason a local file cannot be saved: ' + JSON.stringify(after.msg));
  assert.equal(after.laterCount, 0, 'and nothing is claimed as saved: ' + JSON.stringify(after.laterCount));
});
