// Codec fixtures for the files this browser cannot decode, built on the spot with ffmpeg.
//
// Why these exist: the app has no software decoder, so a file whose video track is HEVC plays as a black frame with
// sound, and one whose audio track is AC-3 plays silently. Measured on this box's Chrome (Linux, headless, no OS
// codecs), with real files: h264+aac in .mkv decodes 36,887 video bytes and 23,777 audio bytes and plays; hevc+aac in
// .mkv decodes 0 video bytes and 24,035 audio bytes with videoWidth 0x0; h264+ac3 in .mkv decodes 39,207 video bytes
// and 0 audio bytes. canPlayType agrees: "probably" for video/x-matroska with avc1+mp4a, and an empty string for
// MKV+HEVC, MP4+HEVC, and audio/mp4 with ac-3, ec-3 or dtsc.
//
// A guard that wants to prove the app says something about such a file needs a real one, not a mocked flag - these are
// built here for that reason, small enough (under 120 KB each) to build inside a test run.
//
// Usage:
//   const fx = require('./vp-codec-fixtures.cjs');
//   fx.file('hevc')   // -> path to an .mkv carrying HEVC video and AAC audio
//   fx.file('ac3')    // -> path to an .mkv carrying H.264 video and AC-3 audio
//   fx.file('h264')   // -> control: .mkv carrying H.264 and AAC, which this browser plays
//   fx.file('silent') // -> control: .mkv carrying H.264 and no audio track
//   fx.file('audio')  // -> control: an .mp3, which is a file with no picture at all
//   fx.file('mp4')    // -> control: H.264 and AAC in .mp4
//   fx.available      // false when ffmpeg or its encoders are missing, so a guard can say so instead of failing
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

let dir = null;
const built = new Map();

function workdir() {
  if (!dir) {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-codec-fx-'));
    process.on('exit', function () { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} });
  }
  return dir;
}

function hasEncoder(name) {
  try {
    const out = cp.execFileSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.indexOf(name) >= 0;
  } catch (e) {
    return false;
  }
}

const SOURCE = ['-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=12', '-f', 'lavfi', '-i', 'sine=frequency=440'];
const H264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-pix_fmt', 'yuv420p'];

const RECIPES = {
  // control: what this browser plays
  h264: { file: 'h264-aac.mkv', args: SOURCE.concat(['-t', '3'], H264, ['-c:a', 'aac', '-shortest']) },
  mp4: { file: 'h264-aac.mp4', args: SOURCE.concat(['-t', '3'], H264, ['-c:a', 'aac', '-shortest']) },
  // the gap: HEVC video, which this browser does not decode
  hevc: { file: 'hevc-aac.mkv', args: SOURCE.concat(['-t', '3', '-c:v', 'libx265', '-preset', 'ultrafast', '-crf', '45',
    '-pix_fmt', 'yuv420p', '-tag:v', 'hvc1', '-c:a', 'aac', '-shortest']), needs: 'libx265' },
  // the other gap: AC-3 audio, which this browser does not decode
  ac3: { file: 'h264-ac3.mkv', args: SOURCE.concat(['-t', '3'], H264, ['-c:a', 'ac3', '-b:a', '192k', '-shortest']), needs: 'ac3' },
  // control: a video with no audio track at all - the case a naive "zero audio bytes" rule would misreport
  silent: { file: 'silent.mkv', args: ['-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=12', '-t', '3'].concat(H264, ['-an']) },
  // control: no picture at all - the case a naive "zero video bytes" rule would misreport
  audio: { file: 'audio.mp3', args: ['-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '3', '-c:a', 'libmp3lame'] }
};

function file(kind) {
  const recipe = RECIPES[kind];
  if (!recipe) throw new Error('vp-codec-fixtures: no recipe for ' + kind + ' (have ' + Object.keys(RECIPES).join(', ') + ')');
  if (built.has(kind)) return built.get(kind);
  const out = path.join(workdir(), recipe.file);
  cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(recipe.args, [out]));
  built.set(kind, out);
  return out;
}

// A guard asks this first and says which encoder is missing, rather than failing on a file that was never built.
function available(kind) {
  if (!hasEncoder('libx264')) return 'ffmpeg has no libx264 encoder';
  const need = RECIPES[kind] && RECIPES[kind].needs;
  if (need && !hasEncoder(need)) return 'ffmpeg has no ' + need + ' encoder';
  return true;
}

module.exports = { file, available, kinds: Object.keys(RECIPES) };
