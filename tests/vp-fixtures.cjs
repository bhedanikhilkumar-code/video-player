// Shared test media, generated on the spot.
// These tests used to point at /tmp/sample.mp4 and /tmp/long.mp4 - files that existed only on the machine where
// they were first written. On a clean checkout every one of them stopped with ENOENT before it measured
// anything, which reads as a broken player rather than a missing prop. Each clip is built once per run and the
// folder is removed on exit.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
let dir = null;
const built = new Map();
function workdir() {
  if (!dir) {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-fixtures-'));
    process.on('exit', function () { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} });
  }
  return dir;
}
// clip('sample.mp4', 5) -> a playable 12 frames a second clip with sound, at that length.
function clip(name, seconds) {
  const key = name + '|' + seconds;
  if (built.has(key)) return built.get(key);
  const file = path.join(workdir(), name);
  cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=12',
    '-f', 'lavfi', '-i', 'sine=frequency=440',
    '-t', String(seconds), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '36',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-y', file]);
  built.set(key, file);
  return file;
}
// broken() -> bytes no browser can decode, for the unplayable-file message.
function broken(name) {
  if (!built.has('broken')) {
    const file = path.join(workdir(), name || 'broken.mp4');
    fs.writeFileSync(file, Buffer.from('this is not a video'));
    built.set('broken', file);
  }
  return built.get('broken');
}
// srt('cues.srt') -> a three-cue subtitle file, for the tests that used to open one another lane had
// left in /tmp. Round 8517: same reason as clip() - a file that exists on one machine is not a fixture.
function srt(name) {
  const key = 'srt|' + name;
  if (built.has(key)) return built.get(key);
  const file = path.join(workdir(), name);
  fs.writeFileSync(file, [
    '1', '00:00:00,000 --> 00:00:02,000', 'First caption line', '',
    '2', '00:00:02,000 --> 00:00:04,000', 'Second caption line', '',
    '3', '00:00:04,000 --> 00:00:05,000', 'Third caption line', ''
  ].join('\n'));
  built.set(key, file);
  return file;
}
module.exports = { clip, broken, srt };
