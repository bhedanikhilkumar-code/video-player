// Round 13227 (w11): a short file whose sound this browser cannot decode ends before the rule that names it can fire.
// Measured on the tip: a 3 s H.264 + AC-3 .mkv plays, decodes 0 audio bytes, and says "Finished - press play to watch
// again." with nothing about the sound; the same audio in a 6 s file gets "No sound: this file's audio is AC-3...".
// The guard drives three real files: the short one must be named, the long one is the control that already worked, and a
// silent video of the same length is the one a careless rule accuses (it has no sound track at all, by design).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('./round538-harness.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-snd-'));
const build = (secs, audio, name) => {
  const args = ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=' + secs];
  if (audio) args.push('-f', 'lavfi', '-i', 'sine=frequency=440:duration=' + secs, '-c:a', audio);
  args.push('-c:v', 'libx264', '-preset', 'ultrafast');
  const out = path.join(dir, name);
  execFileSync('ffmpeg', args.concat([out]));
  return out;
};

test(async ({ p, boot }) => {
  const shortAc3 = build(3, 'ac3', 'short-ac3.mkv');
  const longAc3 = build(6, 'ac3', 'long-ac3.mkv');
  const silent = build(3, null, 'silent.mkv');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(2200);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);

  const playOut = async (file) => {
    await p.setInputFiles('#lpFile', file);
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = false; v.volume = 1; v.play().catch(() => {}); });
    await p.waitForTimeout(9000);
    return p.evaluate(() => {
      const v = document.getElementById('lpVideo'), m = document.getElementById('lpSessionMsg');
      return { ended: v.ended, t: Math.round((v.currentTime || 0) * 10) / 10, audioBytes: v.webkitAudioDecodedByteCount,
               msg: m ? (m.textContent || '') : '' };
    });
  };

  const NO_SOUND = 'No sound: this file\'s audio is AC-3';
  const s = await playOut(shortAc3);
  assert.equal(s.audioBytes, 0, 'the short AC-3 file decodes no audio in this browser');
  assert.ok(s.msg.indexOf(NO_SOUND) >= 0,
    'the short AC-3 file has sound this browser cannot decode, and it ends before the playing rule reaches 3 s, so the line has to be said at the end too - it said: ' + s.msg);

  const l = await playOut(longAc3);
  assert.ok(l.msg.indexOf(NO_SOUND) >= 0, 'the long AC-3 file is still named while it plays - it said: ' + l.msg);

  const q = await playOut(silent);
  assert.equal(q.msg.indexOf('No sound'), -1,
    'a silent video has no sound track by design, so nothing may be said about its sound - it said: ' + q.msg);
  console.log('round 13227: a short AC-3 file names its sound at the end, the long one still does while playing, and a silent video stays silent');
});
