// Run with: node tests/round9883-lane13-a-song-in-full-screen-has-a-surface.browser.cjs
//
// Round 9883 (lane 13): full screen on a song shows a surface, not a black screen.
//
// A song has no picture, so the page's player had nothing to put on the full screen: measured with an audio file, the
// screen was black and the only control on it was the browser's own bar. This asks for the surface instead: the cover
// art the app's own ID3 reader takes out of the file, the title and artist from those tags, whether it is playing, a
// deliberate panel when the file carries no art, a progress bar and a play/pause control. A video's full screen must
// stay untouched, and the browser's bar must come back on the way out.
const assert = require('node:assert/strict');
const wav = require('./round799-sqrt-fixture.cjs');
const video = require('./round548-video-fixture.cjs');

// A tagged blob fed through the same playing event the player fires (the round 3178 instrument), so the guard proves
// the cover path without carrying a binary fixture in the repo.
function ss(n) { return [(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]; }
function frame(id, body) { const n = body.length; return [...Buffer.from(id), (n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255, 0, 0, ...body]; }
const fr = [...frame('TIT2', [3, ...Buffer.from('Kesariya')]), ...frame('TPE1', [3, ...Buffer.from('Arijit Singh')]),
  ...frame('APIC', [3, ...Buffer.from('image/png'), 0, 3, 0, 137, 80, 78, 71, 13, 10, 26, 10, 1])];
const tagBytes = [...Buffer.from('ID3'), 3, 0, 0, ...ss(fr.length), ...fr];

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();

  // the file carries a cover and tags: the page reads them out of the file itself
  await p.evaluate((tb) => {
    const orig = window.fetch;
    window.fetch.__orig = orig;
    window.fetch = function (u) {
      const v = document.getElementById('lpVideo');
      if (String(u) === (v.currentSrc || v.getAttribute('src') || '')) return Promise.resolve(new Response(new Blob([new Uint8Array(tb)], { type: 'audio/mpeg' })));
      return orig.apply(this, arguments);
    };
  }, tagBytes);
  await p.locator('#lpFile').setInputFiles(wav('mono'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(1200);

  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(900);

  const s = await p.evaluate(() => {
    const b = document.getElementById('lpAudioFs');
    if (!b) return { missing: true };
    const art = document.getElementById('lpAudioFsArt'), glyph = document.getElementById('lpAudioFsGlyph');
    const r = b.getBoundingClientRect();
    return {
      on: b.classList.contains('on'),
      shown: getComputedStyle(b).display !== 'none',
      w: Math.round(r.width), h: Math.round(r.height),
      name: document.getElementById('lpAudioFsName').textContent,
      sub: document.getElementById('lpAudioFsSub').textContent,
      state: document.getElementById('lpAudioFsState').textContent,
      artShown: !art.hidden, artSrc: art.src || '', glyphShown: !glyph.hidden,
      full: document.fullscreenElement ? document.fullscreenElement.id : null
    };
  });
  assert.equal(s.missing, undefined, 'the full-screen surface exists');
  assert.equal(s.full, 'lpFullWrap', 'the file player is the full screen');
  assert.equal(s.shown, true, 'the surface is on screen, not a black player');
  assert.ok(s.w >= 600 && s.h >= 300, 'it fills the screen: ' + s.w + 'x' + s.h);
  assert.match(s.artSrc, /^blob:/, 'the cover art is the picture read out of the file');
  assert.equal(s.artShown, true, 'and it is shown');
  assert.equal(s.name, 'Kesariya', 'the title comes from the file tags');
  assert.equal(s.sub, 'Arijit Singh', 'with the artist beside it');
  assert.equal(s.state, 'Playing', 'and that it is playing');

  // the app owns the screen while it is up: the browser's own bar is off, and the surface carries play and pause
  assert.equal(await p.evaluate(() => document.getElementById('lpVideo').controls), false, 'the browser control bar is off under the surface');
  await p.evaluate(() => document.getElementById('lpAudioFsToggle').click());
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.getElementById('lpVideo').paused), true, 'the surface pauses the song');
  assert.equal(await p.evaluate(() => document.getElementById('lpAudioFsState').textContent), 'Paused', 'and says so');
  await p.evaluate(() => document.getElementById('lpAudioFsToggle').click());
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.getElementById('lpVideo').paused), false, 'and plays it again');

  // leaving full screen puts it away and gives the browser's bar back
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => document.getElementById('lpAudioFs').classList.contains('on')), false, 'leaving full screen puts the surface away');
  assert.equal(await p.evaluate(() => document.getElementById('lpVideo').controls), true, 'and gives the browser bar back');

  // a fresh page, and a file with no tags at all: no broken picture, a deliberate panel, and the file's own name
  await p.reload();
  await p.waitForFunction(() => !!document.getElementById('lpFile'), null, { timeout: 20000 });
  await p.locator('#lpFile').setInputFiles(wav('stereo'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.currentSrc; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(900);
  const n = await p.evaluate(() => ({
    artShown: !document.getElementById('lpAudioFsArt').hidden,
    glyphShown: !document.getElementById('lpAudioFsGlyph').hidden,
    name: document.getElementById('lpAudioFsName').textContent
  }));
  assert.equal(n.artShown, false, 'a file with no cover art shows no broken picture');
  assert.equal(n.glyphShown, true, 'and shows the deliberate panel instead');
  assert.match(n.name, /owned-sqrt-fade/, 'naming the file that is playing: ' + n.name);
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(600);

  // and a video's full screen is untouched
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.videoWidth > 0; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => document.getElementById('lpAudioFs').classList.contains('on')), false, 'a video in full screen gets no song surface');

  assert.deepEqual(errors, []);
  console.log('PASS full screen on a song shows its cover art and tags, or a deliberate panel and its file name, and a video is untouched.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
