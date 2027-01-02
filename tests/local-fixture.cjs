// Shared local-file fixtures for the player's device-file guards.
//
// Round 14633 (w12): eight guards hand the file input a path under /tmp that nothing in the repo ever writes -
// /tmp/fixture60.mp4, /tmp/fixture30.mp4 and /tmp/fixture-30s.mp4. On a clean box each of them died with
// "ENOENT: no such file or directory, stat '/tmp/fixture60.mp4'" before it reached a single assertion, so the suite read
// as "these guards exist" while none of them could fail for the reason it names. The file is written here, once per
// process, only when it is missing, so a guard that runs alone still has it.
//
// The bytes are a plain PCM tone in a WAV container, the same shape round 12883 writes for its own fixture: the player
// only needs a decodable audio stream with a known duration, and a file it can seek in.
const fs = require('node:fs');
const path = require('node:path');

function toneWav(secs, rate) {
  rate = rate || 8000;
  const frames = rate * secs;
  const b = Buffer.alloc(44 + frames * 4);
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) {
    const t = i / rate;
    const tone = Math.round(4000 * Math.sin(2 * Math.PI * 220 * t));
    b.writeInt16LE(tone, 44 + i * 4); b.writeInt16LE(tone, 46 + i * 4);
  }
  return b;
}

// Round 14653 (w12): '/tmp/fixture-30s.mp4' is the file a guard FLOATS - 14205 presses q with it open and expects
// picture in picture. A tone in a WAV container has no video track, so the app hid the PiP button (round 9805: a file with
// no picture has nothing to float) and the key did nothing; the guard looked like a broken promise when the fixture was the
// thing that was wrong. That one is copied from tests/fixtures/video-30s.mp4, a 30 s 160x120 file with a picture and a
// sound. The tone-only names stay tone-only: 13997 asks what a file with no picture says about its controls.
const VIDEO30 = require('./fixtures/video-30s.b64.js');
const FIXTURES = {
  '/tmp/fixture60.mp4': 60,
  '/tmp/fixture30.mp4': 30,
  '/tmp/fixture-one-audio.mp4': 30
};

function ensure() {
  ensureExtra();
  try {
    var have = 0;
    try { have = fs.statSync('/tmp/fixture-30s.mp4').size; } catch (e) {}
    if (have < 1000) fs.writeFileSync('/tmp/fixture-30s.mp4', Buffer.from(VIDEO30, 'base64'));
  } catch (e) {}
  Object.keys(FIXTURES).forEach(function (file) {
    try { if (fs.statSync(file).size > 44) return; } catch (e) {}
    try { fs.writeFileSync(file, toneWav(FIXTURES[file])); } catch (e) {}
  });
  return FIXTURES;
}


// Round 14657 (w12): the same dead-by-fixture shape in the guards that play a real video. Nine of them read
// /tmp/clip.webm (scripts/make-clip.sh makes one with ffmpeg, and nothing in a test run calls that script), one reads
// /tmp/clip2.webm, 14328 reads /tmp/probe.mp4 and 9650 reads /tmp/big.vtt. None of those paths is written by anything a
// guard run does, so on a clean box each died before its first assertion. The bytes live beside this file as base64 and are
// written here, once per process, only when the path is missing.
// Round 14747 (w12): three guards picked their file out of '../w6-files/', a directory beside w6's clone and in no repo -
// so on every other box they died with ENOENT before their first assertion. The 320x240 file they need is here now.
const CLIPS = {
  '/tmp/clip-320x240.mp4': require('./fixtures/video-320x240.b64.js'),
  '/tmp/clip.webm': require('./fixtures/clip-webm.b64.js'),
  // w15 (round 17684): two language guards hand the player /tmp/clip20.webm and nothing in the repo ever wrote it, so on a
  // clean box they died with ENOENT before their first assertion. Same bytes, one more name.
  '/tmp/clip20.webm': require('./fixtures/clip-webm.b64.js'),
  '/tmp/clip2.webm': require('./fixtures/clip2-webm.b64.js'),
  '/tmp/probe.mp4': require('./fixtures/probe-mp4.b64.js')
};

function ensureExtra() {
  Object.keys(CLIPS).forEach(function (file) {
    try { if (fs.statSync(file).size > 1000) return; } catch (e) {}
    try { fs.writeFileSync(file, Buffer.from(CLIPS[file], 'base64')); } catch (e) {}
  });
}

module.exports = ensure;
module.exports.FIXTURES = FIXTURES;
