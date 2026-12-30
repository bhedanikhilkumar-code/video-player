// Round 13218 (w11): a video file the browser cannot open is called "not a video or audio file" when its container is
// not one the app's sniffer knows. Measured on the base through the app's own file input, with real files built by
// ffmpeg: .wmv (ASF), .flv and .vob (MPEG-PS) all come back "This file is not a video or audio file. Choose a media
// file." while .avi and .mkv already get the sentence that names the container and says what to convert to. A .txt gets
// the "not a video or audio file" sentence and should keep it: that is the one case where the app is right.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('./round538-harness.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-cx-'));
const ff = (args, out) => { execFileSync('ffmpeg', ['-v', 'error', '-y'].concat(args, [out])); return out; };

function build() {
  const files = {};
  files.wmv = ff(['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=1', '-c:v', 'wmv2'], path.join(dir, 'c.wmv'));
  files.flv = ff(['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=1', '-c:v', 'flv1'], path.join(dir, 'c.flv'));
  files.vob = ff(['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=1', '-c:v', 'mpeg2video', '-f', 'vob'], path.join(dir, 'c.vob'));
  files.txt = path.join(dir, 'c.txt');
  fs.writeFileSync(files.txt, 'this is not a video\n');
  return files;
}

test(async ({ p, boot }) => {
  const files = build();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(2200);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);

  const read = async (file) => {
    await p.setInputFiles('#lpFile', file);
    await p.waitForTimeout(4200);
    return p.evaluate(() => {
      const m = document.getElementById('lpSessionMsg');
      return { text: m ? (m.textContent || '') : '', hidden: m ? m.hidden : null };
    });
  };

  const NOT_MEDIA = 'not a video or audio file';
  for (const [kind, label] of [['wmv', 'WMV'], ['flv', 'FLV'], ['vob', 'MPEG']]) {
    const got = await read(files[kind]);
    assert.ok(!got.text.includes(NOT_MEDIA),
      'the ' + label + ' file is a video, so the app must not call it "not a video or audio file" - it said: ' + got.text);
    assert.ok(new RegExp('This ' + label + ' file uses a format this browser cannot play').test(got.text),
      'the ' + label + ' file is named by its container, with the sentence that says what to convert to - it said: ' + got.text);
  }
  const txt = await read(files.txt);
  assert.ok(txt.text.includes(NOT_MEDIA),
    'a text file really is not a video or audio file, so that sentence stays - it said: ' + txt.text);
  console.log('round 13218: WMV, FLV and MPEG-PS are named; a text file is still not a media file');
});
