// Round 13212 (w11): a local file whose video track this browser cannot decode says so, instead of playing a black
// frame with sound and saying nothing.
//
// Measured on the base with real files built by ffmpeg and opened through the app's own file input: HEVC in .mkv reports
// duration 3 s, plays, decodes 0 video bytes, videoWidth 0x0, decodes 24,035 audio bytes, and the app showed no message
// at all. The same file in H.264 decodes 36,887 video bytes and shows a picture.
//
// The guard is written against the six fixtures rather than a mocked flag, because the whole question is what this
// browser does with these files. Five of them are controls: the rule must stay silent for a file it should not accuse,
// and the two that matter most are the audio file (no picture by design) and the silent video (no sound by design).
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');
const fx = require('./vp-codec-fixtures.cjs');

const LINE = "This file's picture can't be played here";

test(async ({ p, boot, errors }) => {
  for (const kind of ['h264', 'mp4', 'hevc', 'ac3', 'silent', 'audio']) {
    const ready = fx.available(kind);
    assert.equal(ready, true, 'this guard needs the fixture for ' + kind + ': ' + ready);
  }

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(2200);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);

  const open = async (kind) => {
    await p.setInputFiles('#lpFile', fx.file(kind));
    await p.waitForTimeout(1800);
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      v.muted = true;
      if (v.play) v.play().catch(() => {});
    });
    await p.waitForTimeout(2600);
    return p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      const line = document.getElementById('lpPicMsg');
      return {
        t: Math.round((v.currentTime || 0) * 10) / 10,
        w: v.videoWidth,
        shown: line ? !line.hidden : false,
        text: line ? (line.textContent || '') : '',
        bytes: (typeof v.webkitVideoDecodedByteCount === 'number') ? v.webkitVideoDecodedByteCount : null
      };
    });
  };

  // Controls first: the line must not appear for any file it should not accuse.
  for (const kind of ['h264', 'mp4', 'ac3', 'silent', 'audio']) {
    const r = await open(kind);
    assert.ok(r.t > 0.5, kind + ' is playing, so the check has something to judge: t=' + r.t);
    assert.equal(r.shown, false, kind + ' must not be accused: the line stayed hidden for a file that plays'
      + ' (videoWidth ' + r.w + ', video bytes ' + r.bytes + ')');
  }

  // And the file this is about.
  const hevc = await open('hevc');
  assert.ok(hevc.t > 0.5, 'the HEVC file plays (its audio decodes), so the check runs: t=' + hevc.t);
  assert.equal(hevc.w, 0, 'the HEVC file has no picture, which is the premise: videoWidth ' + hevc.w);
  assert.equal(hevc.shown, true, 'the HEVC file is told its picture cannot be played');
  assert.ok(hevc.text.indexOf(LINE) >= 0, 'and the line says which half is missing: ' + JSON.stringify(hevc.text.slice(0, 120)));
  assert.ok(/sound still plays/i.test(hevc.text), 'and names the half that works: ' + JSON.stringify(hevc.text.slice(0, 160)));

  assert.deepEqual(errors, [], 'no page errors');
});
