// Run with: node tests/round9805-lane13-pip-needs-a-picture.browser.cjs
//
// Round 9805 (lane 13): a file with no picture has nothing to float.
//
// The PiP chip says what it does by being there. Measured before this round, with a music file open and playing:
// #lpPip was visible and enabled, and a press answered "PiP not available" - a sentence that blames the browser for
// a limit of the file. requestPictureInPicture rejects for a media element with no video track, so no browser can
// float an MP3, and the same was true of the automatic route: with Auto PiP on, the page handed the OS an
// "enterpictureinpicture" action that could only fail silently.
//
// Three states, because the fix must not cost the state that was already right:
//   - no file open: the chip stays visible and still answers "Play a file first" (its own words, unchanged);
//   - an audio file open: the chip is not offered, and the OS is not handed the action;
//   - a video file open: the chip is offered, the OS is handed the action, and a press really opens the window.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

// A music file with a real audio track and no video track - the file a person opens to listen to something.
function musicFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-pip-audio9805-'));
  const file = path.join(dir, 'no-picture.mp3');
  try {
    cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6',
      '-metadata', 'title=No Picture', '-id3v2_version', '3', '-y', file]);
    return { name: 'no-picture.mp3', mimeType: 'audio/mpeg', buffer: fs.readFileSync(file) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // What the page hands the OS: the action handlers are the controls a person uses from the notification or the
  // lock screen, so recording them is how this test sees the half that runs when the app is not in front.
  await p.addInitScript(() => {
    window.__msHandlers = [];
    if (!navigator.mediaSession) return;
    const orig = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
    navigator.mediaSession.setActionHandler = function (name, fn) {
      window.__msHandlers.push(name + '=' + (fn ? 'on' : 'null'));
      return orig(name, fn);
    };
  });
  await boot();
  // Auto PiP on, so its handler is one the OS would call.
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.autoPip539 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await boot();

  const chip = () => p.evaluate(() => {
    const b = document.getElementById('lpPip'), v = document.getElementById('lpVideo');
    return { hidden: b.hidden, text: b.textContent, videoWidth: v.videoWidth, src: !!v.currentSrc, handlers: window.__msHandlers.slice() };
  });
  const load = async (f) => {
    await p.locator('#lpFile').setInputFiles(f);
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await p.evaluate(() => document.getElementById('lpVideo').play().catch(() => {}));
    await p.waitForTimeout(1200);
  };

  // 1. no file open: the chip is visible, and a press still gets the app's own answer.
  const empty = await chip();
  assert.equal(empty.hidden, false, 'with no file open the PiP chip is still offered');
  await p.locator('#lpPip').click({ timeout: 8000 });
  await p.waitForTimeout(300);
  assert.equal((await chip()).text, 'Play a file first', 'and a press still answers "Play a file first"');

  // 2. an audio file open and playing: nothing to float, so the chip is not offered and the OS is not told otherwise.
  await load(musicFile());
  const audio = await chip();
  assert.equal(audio.src, true, 'the audio file really is open');
  assert.equal(audio.videoWidth, 0, 'and it really has no picture');
  assert.equal(audio.hidden, true, 'so the PiP chip is not offered for it');
  assert.ok(!audio.handlers.includes('enterpictureinpicture=on'),
    'and the OS is not handed an automatic-PiP action that could only fail for it (handlers: ' + audio.handlers.join(', ') + ')');

  // 3. a video file open: the chip comes back, the OS is handed the action, and a press opens the window.
  await load(require('./round548-video-fixture.cjs')());
  const video = await chip();
  assert.ok(video.videoWidth > 0, 'the video file really has a picture');
  assert.equal(video.hidden, false, 'so the PiP chip is offered again');
  assert.ok(video.handlers.includes('enterpictureinpicture=on'),
    'and the OS is handed the automatic-PiP action (handlers: ' + video.handlers.join(', ') + ')');
  await p.locator('#lpPip').click({ timeout: 8000 });
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => !!document.pictureInPictureElement), true,
    'and a press on the chip still opens the floating window');
  await p.evaluate(() => { if (document.pictureInPictureElement) document.exitPictureInPicture(); });

  assert.deepEqual(errors, []);
  console.log('PASS a file with no picture is not offered a floating window: no file keeps the chip and its ' +
    '"Play a file first" answer, an audio file hides it and is not armed for automatic PiP, a video file gets both back ' +
    'and still opens the window.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
