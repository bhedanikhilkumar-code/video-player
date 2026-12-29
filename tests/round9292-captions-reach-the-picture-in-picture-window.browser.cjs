// Round 9292: captions reach the picture-in-picture window.
//
// PiP is a surface that cannot contain DOM, so the app's own caption bar can never appear in it. Measured on 34a2f15
// with a sidecar .vtt loaded and a cue on screen: lpVideo.textTracks.length was 0 - the cues lived only in #subOv314 -
// so the window showed the picture and no words at all.
//
// While PiP is up the loaded cues are mirrored into a native text track and the page's own bar steps aside; both are
// undone on exit. What this test does NOT verify is the drawing inside the PiP window itself - that is the browser's
// rendering, and the harness may not open a real window. It verifies the track, its cues, the bar stepping aside and
// the restore, and says so rather than claiming the window was seen.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9292-'));
  const A = path.join(dir, 'pip.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nFirst caption in the window.\n\n00:00:05.000 --> 00:00:10.000\nSecond caption in the window.\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'pip.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 1; v.play().catch(() => {}); });
  await p.waitForTimeout(700);

  const read = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const ov = document.getElementById('subOv314');
    const t = window.__vpPip9292 ? window.__vpPip9292.track() : null;
    return {
      tracks: v.textTracks.length,
      cues: t && t.cues ? Array.from(t.cues).map((c) => [Math.round(c.startTime), Math.round(c.endTime), String(c.text).slice(0, 30)]) : null,
      mode: t ? t.mode : null,
      barHidden: !!ov.hidden,
    };
  });

  const before = await read();
  assert.equal(before.tracks, 0, 'a local file carries no native text track before picture-in-picture (' + JSON.stringify(before) + ')');
  assert.equal(before.barHidden, false, 'and the page draws its own caption bar');

  // The harness may not open a real window; the event is what the app listens for either way.
  const opened = await p.evaluate(async () => {
    const v = document.getElementById('lpVideo');
    try {
      if (v.requestPictureInPicture) { await v.requestPictureInPicture(); return !!document.pictureInPictureElement; }
    } catch (e) { return 'threw: ' + e.message.slice(0, 40); }
    return false;
  });
  await p.waitForTimeout(700);
  if (!opened) await p.evaluate(() => document.dispatchEvent(new Event('enterpictureinpicture')));
  await p.waitForTimeout(500);

  const during = await read();
  assert.ok(during.tracks >= 1, 'a native text track is attached while picture-in-picture is up (' + JSON.stringify(during) + ')');
  assert.equal(during.mode, 'showing', 'and it is set to show');
  assert.ok(during.cues && during.cues.length === 2, 'with the file\'s two cues on it (' + JSON.stringify(during.cues) + ')');
  assert.match(JSON.stringify(during.cues), /First caption in the window/, 'carrying the cue text');
  assert.equal(during.barHidden, true, 'and the page\'s own bar has stepped aside so nobody reads two sets of words');

  if (opened) await p.evaluate(() => document.exitPictureInPicture());
  else await p.evaluate(() => document.dispatchEvent(new Event('leavepictureinpicture')));
  await p.waitForTimeout(600);

  const after = await read();
  assert.equal(after.mode === null || after.mode === 'disabled', true, 'the track is no longer showing after the window closes (' + JSON.stringify(after) + ')');
  assert.equal(after.barHidden, false, 'and the page\'s own bar is back');

  console.log('PASS the cues are mirrored into a native track while picture-in-picture is up, the page bar steps aside, and both are undone on exit' + (opened ? ' (a real window opened)' : ' (no real window in this harness - the drawing inside it is unverified)'));
});
