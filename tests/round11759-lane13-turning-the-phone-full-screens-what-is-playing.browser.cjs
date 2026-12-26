// Run with: node tests/round11759-lane13-turning-the-phone-full-screens-what-is-playing.browser.cjs
//
// Round 11759 (lane 13): "Turn for full screen" does what its sentence says for every player, and only closes a full
// screen it opened itself.
//
// The chip's sentence was "On a phone, turning sideways while a video plays enters full screen; turning back upright
// leaves it." Measured at a phone-sized coarse-pointer viewport with the chip on: a link turned to landscape entered
// full screen on #frameBox, while a local video and a song entered nothing at all - the rule asked for the link's id
// and the link player's state. The app full-screens all three by hand, so the rule is about what is playing now.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
const song = require('./round799-sqrt-fixture.cjs');

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // A phone, whatever pass this is: the rule is written for a coarse pointer.
  // The page cannot really rotate in a test, so the rotation is the media query the app listens to: a stub whose
  // matches flips and whose change listeners are called, which is the half the app owns.
  await p.addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    const flat = () => ({ matches: true, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    window.__mq = { matches: false, listeners: [], addEventListener(t, f) { if (t === 'change') this.listeners.push(f); }, removeEventListener() {}, addListener(f) { this.listeners.push(f); }, removeListener() {} };
    window.__turn = (land) => { window.__mq.matches = !!land; window.__mq.listeners.slice().forEach((f) => f({ matches: !!land })); };
    window.matchMedia = (q) => {
      if (q === '(pointer: coarse)') return flat();
      if (q === '(orientation: landscape)') return window.__mq;
      return mm(q);
    };
  });
  await p.setViewportSize(PORTRAIT);
  await boot();
  assert.equal(await p.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'the page sees a touch screen');

  const chip = await p.evaluate(() => {
    const b = document.getElementById('fsLandBtn311');
    if (!b) return { found: false };
    b.click();
    let pref = null;
    try { pref = JSON.parse(localStorage.getItem('vp-prefs.v1') || 'null').r311; } catch (e) {}
    return { found: true, on: !!(pref && pref.fsLand === 1), text: b.getAttribute('aria-label') || '' };
  });
  assert.equal(chip.found, true, 'the chip exists');
  assert.equal(chip.on, true, 'the chip is on');

  const screen = () => p.evaluate(() => {
    const fe = document.fullscreenElement, v = document.getElementById('lpVideo');
    return { fs: fe && fe.id, holdsVideo: !!(fe && fe.contains(v)), songSurface: document.getElementById('lpAudioFs').classList.contains('on') };
  });
  const turn = async (land) => { await p.evaluate((l) => window.__turn(l), land === LANDSCAPE); await p.waitForTimeout(1200); return screen(); };

  // A local video: the sentence's promise, and the surface has to hold the picture.
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(900);
  const fileTurned = await turn(LANDSCAPE);
  assert.equal(fileTurned.fs, 'lpFullWrap', 'a local video turned sideways goes full screen on its own surface: ' + fileTurned.fs);
  assert.equal(fileTurned.holdsVideo, true, 'and the picture is on that screen');
  const fileBack = await turn(PORTRAIT);
  assert.equal(fileBack.fs, null, 'and turning back leaves it: ' + fileBack.fs);

  // A song: the same rule, on the surface the song already has.
  const pay = song('mono');
  await p.locator('#lpFile').setInputFiles(pay);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(900);
  const songTurned = await turn(LANDSCAPE);
  assert.equal(songTurned.fs, 'lpFullWrap', 'a song turned sideways goes full screen too: ' + songTurned.fs);
  assert.equal(songTurned.songSurface, true, 'on the song surface, which is what that screen is for');
  const songBack = await turn(PORTRAIT);
  assert.equal(songBack.fs, null, 'and turning back leaves it: ' + songBack.fs);

  // The control that proves the setting is what does this: off, the same song turned sideways enters nothing.
  await p.evaluate(() => document.getElementById('fsLandBtn311').click());
  await p.waitForTimeout(300);
  const offTurned = await turn(LANDSCAPE);
  assert.equal(offTurned.fs, null, 'with the chip off nothing goes full screen on a turn: ' + offTurned.fs);
  await p.evaluate(() => document.getElementById('fsLandBtn311').click());
  await p.waitForTimeout(300);

  // The rule never closes a full screen the person opened themselves.
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(900);
  const byHand = await screen();
  assert.equal(byHand.fs, 'lpFullWrap', 'the person opened full screen by hand');
  await p.evaluate(() => window.__turn(true));
  await p.waitForTimeout(1000);
  const stillThere = await screen();
  assert.equal(stillThere.fs, 'lpFullWrap', 'turning sideways keeps it: ' + stillThere.fs);
  await p.evaluate(() => window.__turn(false));
  await p.waitForTimeout(1000);
  const keptBack = await screen();
  assert.equal(keptBack.fs, 'lpFullWrap', 'and turning back does not take away a full screen the person chose: ' + keptBack.fs);

  // The sentence the chip carries says what the rule is about, since the rule now covers all three players.
  assert.match(chip.text, /while something is playing/, 'and it says the rule is about something playing: ' + chip.text);

  assert.deepEqual(errors, []);
  console.log('PASS turning the phone full-screens the local file and the song, and never closes a full screen the person opened.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
