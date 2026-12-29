// Round 13230 (w11): the Matroska reader. The app has no demuxer, so nothing it holds can be handed to a decoder even if
// one is ever added: a .mkv is a Blob and the page can only sniff its first bytes. This reads a real file and returns the
// track's codec ids, the frame payloads, and - the part that decides whether a decoder could ever be configured - the
// track's CodecPrivate, because Matroska keeps VPS/SPS/PPS in the track and not in the stream. Measured on this box: the
// first frame of an HEVC .mkv is an IDR (NAL type 20) carrying no parameter sets at all.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('./round538-harness.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-mkv-'));
const build = (codec, name) => {
  const args = ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=3',
                '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-c:v', codec, '-c:a', 'aac'];
  if (codec === 'libx264') args.push('-preset', 'ultrafast');
  const out = path.join(dir, name);
  execFileSync('ffmpeg', args.concat([out]));
  return out;
};

test(async ({ p, boot }) => {
  const hevc = build('libx265', 'hevc.mkv');
  const avc = build('libx264', 'avc.mkv');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(2200);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);

  const read = async (file) => p.evaluate(async (bytes) => {
    if (typeof window.vpMkvRead !== 'function') return { missing: true };
    const blob = new Blob([new Uint8Array(bytes)], { type: 'video/x-matroska' });
    const r = await window.vpMkvRead(blob);
    const sets = (r.video && r.video.private && window.vpMkvParamSets) ? window.vpMkvParamSets(r.video.private) : [];
    return { missing: false, codecs: r.codecs, frames: r.frames.length, laced: r.laced,
             videoCodec: r.video ? r.video.codec : null, privateBytes: r.video && r.video.private ? r.video.private.length : 0,
             setTypes: sets.map((s) => s.type), firstFrame: r.frames.length ? r.frames[0].data.length : 0 };
  }, Array.from(fs.readFileSync(file)));

  const h = await read(hevc);
  assert.equal(h.missing, false, 'the page has a Matroska reader: window.vpMkvRead');
  assert.ok(h.codecs.indexOf('V_MPEGH/ISO/HEVC') >= 0, 'the reader names the HEVC track: ' + JSON.stringify(h.codecs));
  assert.ok(h.codecs.indexOf('A_AAC') >= 0, 'the reader names the audio track too: ' + JSON.stringify(h.codecs));
  assert.ok(h.frames >= 30, 'the reader returns the frame payloads, not just the track list: ' + h.frames + ' frames');
  assert.equal(h.laced, 0, 'these files carry no laced blocks, so none may be dropped: ' + h.laced);
  assert.ok(h.privateBytes > 0, 'the HEVC track carries its CodecPrivate, where the parameter sets live: ' + h.privateBytes + ' bytes');
  for (const t of [32, 33, 34]) {
    assert.ok(h.setTypes.indexOf(t) >= 0, 'CodecPrivate yields the parameter set with NAL type ' + t + ' (VPS 32, SPS 33, PPS 34): ' + JSON.stringify(h.setTypes));
  }

  const a = await read(avc);
  assert.ok(a.codecs.indexOf('V_MPEG4/ISO/AVC') >= 0, 'the same reader names an H.264 track: ' + JSON.stringify(a.codecs));
  assert.ok(a.frames >= 30, 'and returns its frames: ' + a.frames);
  assert.ok(a.privateBytes > 0, 'and its CodecPrivate: ' + a.privateBytes + ' bytes');
  console.log('round 13230: the reader returns the tracks, the frames and the CodecPrivate that holds the parameter sets');
});
