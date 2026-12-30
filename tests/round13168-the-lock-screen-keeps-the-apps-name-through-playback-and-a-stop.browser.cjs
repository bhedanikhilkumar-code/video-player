// GUARD-BUDGET: 90 s - measured 18.7 s green and 18.6 s red on the tip (2026-12-21), and the wait for the artwork timer alone may take 20 s on a loaded box, against a 5 s default it would be killed by.
// Run: node tests/round13168-the-lock-screen-keeps-the-apps-name-through-playback-and-a-stop.browser.cjs
// Round 13168 (lane 13): the app names a local file itself - the name without its extension as the title, "Local file" as
// the artist - and the lock screen shows that name while the file is loaded. Measured on the tip: 1.2 s after playback
// starts, the artwork capture rewrites the session with the raw file name ("Quiet-map demo.mp4") and "HD Video Player",
// so the name a person sees on the lock screen grows a file extension mid-playback and stays that way through a stop.
// The artwork capture exists to put a still of the video on the lock screen; the name is not its to change. This guard
// holds the app's name through playback and through the stop, and holds the artwork the capture is there to add.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });

  const session = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    return {
      has: !!m,
      title: m ? m.title : null,
      artist: m ? m.artist : null,
      artwork: m && m.artwork ? Array.from(m.artwork).map((a) => ({ src: String(a.src || ''), sizes: a.sizes || '' })) : [],
      state: navigator.mediaSession.playbackState,
      paused: window.lpVideo ? lpVideo.paused : null
    };
  });

  const loaded = await session();
  assert.equal(loaded.has, true, 'premise: the loaded file has a media session');
  assert.ok(loaded.title && loaded.title.length > 0, 'premise: the loaded file has a title on the session');
  assert.ok(!/\.[a-z0-9]{1,5}$/i.test(loaded.title), 'premise: the app names the file without its extension, saw ' + loaded.title);
  assert.ok(loaded.artist && loaded.artist.length > 0, 'premise: the loaded file has an artist on the session');

  await p.evaluate(() => lpVideo.play().catch(() => {}));

  // The artwork capture is the timer that repaints the session, so wait for its result rather than for a clock.
  await p.waitForFunction(() => {
    const m = navigator.mediaSession.metadata;
    return !!(m && m.artwork && m.artwork.length > 0);
  }, null, { timeout: 20000 });

  const playing = await session();
  assert.equal(playing.title, loaded.title, 'the title during playback is the name the app gave the file, saw ' + playing.title);
  assert.equal(playing.artist, loaded.artist, 'the artist during playback is the one the app set, saw ' + playing.artist);
  assert.ok(playing.artwork.length >= 1, 'the artwork capture still puts a still of the video on the session');
  assert.match(playing.artwork[0].src, /^data:image\//, 'the artwork is the captured frame');

  await p.evaluate(() => {
    const b = document.getElementById('lpPauseStartBtn');
    if (!b) throw new Error('premise: the stop control #lpPauseStartBtn is on the page');
    b.click();
  });
  await p.waitForFunction(() => navigator.mediaSession.playbackState === 'paused', null, { timeout: 10000 });

  const stopped = await session();
  assert.equal(stopped.paused, true, 'premise: the stop control stopped the video');
  assert.equal(stopped.state, 'paused', 'the session reports the pause');
  assert.equal(stopped.title, loaded.title, 'a stop keeps the title the session had during playback, saw ' + stopped.title);
  assert.equal(stopped.artist, loaded.artist, 'a stop keeps the artist the session had during playback, saw ' + stopped.artist);
  assert.ok(stopped.artwork.length >= 1, 'a stop keeps the artwork the session had during playback');

  console.log('PASS 13168: the lock screen keeps the app\'s name (' + loaded.title + ' / ' + loaded.artist + ') through playback and a stop, and the artwork capture still lands');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13168: ' + e.message); process.exit(1); });
