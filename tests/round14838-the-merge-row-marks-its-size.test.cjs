// Round 14838 (downloader): the size on a format row that needs an audio merge is marked as the video stream's.
//
// The row for a video-only stream says "720p mp4 H.264 (~12 MB) + audio merge": the number is the video stream's own size, and the
// file that arrives is that stream plus the sound track the merge pulls in. Measured on this tree (node, the shipped label expression,
// 2026-12-27): the row reads "(~12 MB)" exactly as a row whose number is the whole file does, so a person comparing rows has no way to
// see that one of them grows by the sound and the other does not. A live merge of the same shape lands a few megabytes over the row.
//
// Three claims, three proofs, on the shipped expression lifted out of the bundle:
//   1. a video-only row marks the size as the video stream's and still says the merge happens;
//   2. a video+audio row keeps the plain size, because that number is the file's;
//   3. a row the site gives no size for says nothing about size at all.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(dir).filter((f) => /^app-2\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the card bundle is where this test expects it');
const src = fs.readFileSync(path.join(dir, bundle), 'utf8');

const mbSrc = src.match(/function mb\(n\) \{[^}]*\}/);
assert.ok(mbSrc, 'the size formatter is still there');
const labSrc = src.match(/var lab = \(f\.height[^;]*;/);
assert.ok(labSrc, 'the row label is still built in one expression');
const mb = new Function('return ' + mbSrc[0])();
const label = new Function('f', 'T', 'mb', 'codec', 'var out; ' + labSrc[0] + ' return lab;');

const T = (s) => s;

const videoOnly = label({ height: 720, ext: 'mp4', kind: 'video', size: 12582912 }, T, mb, 'H.264');
const bothStreams = label({ height: 360, ext: 'mp4', kind: 'video+audio', size: 4194304 }, T, mb, 'H.264');
const noSize = label({ height: 480, ext: 'mp4', kind: 'video+audio', size: null }, T, mb, 'H.264');

assert.match(videoOnly, /\+ audio merge/, 'the row still says the sound is merged in: ' + JSON.stringify(videoOnly));
assert.match(videoOnly, /video ~12 MB/, 'and the size it shows is marked as the video stream\'s, not the file\'s: ' + JSON.stringify(videoOnly));
assert.doesNotMatch(videoOnly, /\(~12 MB\)/, 'so it does not read as the whole file\'s size: ' + JSON.stringify(videoOnly));

assert.match(bothStreams, /\(~4\.0 MB\)/, 'a row whose number really is the file keeps the plain size: ' + JSON.stringify(bothStreams));
assert.doesNotMatch(bothStreams, /video ~/, 'and is not marked as a stream: ' + JSON.stringify(bothStreams));

assert.doesNotMatch(noSize, /MB/, 'a row with no size from the site says nothing about size: ' + JSON.stringify(noSize));

console.log('ok - the merge row marks its size as the video stream\'s, a whole-file row keeps the plain size, and no size says nothing');
