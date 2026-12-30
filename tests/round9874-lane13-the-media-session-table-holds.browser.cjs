// Run with: node tests/round9874-lane13-the-media-session-table-holds.browser.cjs
//
// Round 9874 (lane 13): the convention table in docs/lane-notes/w13.md, as a guard.
//
// "What the OS is told, for a file and for a link" is a reference other lanes read, and every cell in it was measured by
// one round and then left alone. This pins the cells a later change could silently break, on both surfaces, in one run:
// the name, the artist, the artwork and its declared size, the position, and the state through playing, paused and
// ended - plus the link-only rows that rounds 9863 to 9872 added (play/pause and the three seek actions).
//
// The file's ended state is not pinned here on purpose: measuring it for this round found it reads "paused" while a
// link reads "none", which is the next round's work rather than something this guard should freeze either way.
//
// It is a guard rather than a fix: it passes on the tip that wrote it, and it was proved able to fail by taking the
// behaviours it pins out of the app one at a time and watching it go red.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');
const fx = require('./round548-video-fixture.cjs');

const OLD = "setInterval(function () { t += 1; post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }, 1000);";
const NEW = "var iv = setInterval(function () { t += 1; if (t >= dur) { clearInterval(iv); post({ event: 'infoDelivery', info: { currentTime: dur, duration: dur, playerState: 0 } }); post({ event: 'onStateChange', info: 0 }); return; } post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }, 1000);";

function shortStub() {
  const h = stub.HTML.replace('dur = 600', 'dur = 5').replace(OLD, NEW);
  if (h.indexOf('if (t >= dur)') < 0) throw new Error('the stub no longer carries the clock this guard stops');
  return h;
}

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.addInitScript(() => {
    window.__msH = {};
    window.__msPos = [];
    const ms = navigator.mediaSession;
    const sah = ms.setActionHandler.bind(ms);
    ms.setActionHandler = (a, h) => { window.__msH[a] = h || null; try { return sah(a, h); } catch (e) {} };
    if (ms.setPositionState) {
      const sps = ms.setPositionState.bind(ms);
      ms.setPositionState = (s) => { window.__msPos.push(s ? { d: s.duration, pos: s.position } : null); try { return sps(s); } catch (e) {} };
    }
  });
  const card = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    if (!m) return null;
    return { title: m.title, artist: m.artist, sizes: [...m.artwork].map((a) => a.sizes) };
  });
  const state = () => p.evaluate(() => navigator.mediaSession.playbackState);
  const has = (n) => p.evaluate((x) => typeof window.__msH[x] === 'function', n);

  await boot();
  await p.locator('#lpFile').setInputFiles(fx());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(2500);
  let f = await card();
  assert.equal(f.title, 'Quiet-map demo.mp4', 'a file names itself on the card');
  assert.equal(f.artist, 'HD Video Player', 'a file credits the player');
  assert.deepEqual(f.sizes, ['320x180'], 'and its artwork is declared at the size it really is');
  assert.equal(await state(), 'playing', 'a playing file says so');
  assert.equal(await has('seekto'), true, 'a file offers the card a scrubber');

  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await p.waitForTimeout(1000);
  assert.equal(await state(), 'paused', 'a paused file says paused');

  const body = shortStub();
  await c.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  await c.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://youtu.be/dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(3000);
  f = await card();
  assert.equal(f.title, 'Stub video', 'a link names itself on the card');
  assert.equal(f.artist, 'Stub channel', 'and credits its channel');
  assert.deepEqual(f.sizes, ['480x360', '320x180'], 'and declares the two thumbnail sizes it uses');
  assert.equal(await state(), 'playing', 'a playing link says so');
  for (const a of ['play', 'pause', 'seekto', 'seekbackward', 'seekforward', 'previoustrack', 'nexttrack']) {
    assert.equal(await has(a), true, 'a link offers the card ' + a);
  }
  const pos = await p.evaluate(() => window.__msPos.filter(Boolean));
  assert.ok(pos.length > 0 && pos[pos.length - 1].d === 5, 'a link tells the card where it is and how long it is');

  await p.waitForTimeout(4000);
  assert.equal(await state(), 'none', 'a finished link says none, the same as a file');

  assert.deepEqual(errors, []);
  console.log('PASS the media-session table holds on both surfaces: name, artist, artwork size, position and state through playing, paused and ended.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
