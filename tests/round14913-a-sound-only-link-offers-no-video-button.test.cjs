// Round 14913 (downloader): a link with no picture does not offer the video buttons.
//
// Measured on this card (browser, stubbed API, 2026-12-27): a SoundCloud track, whose formats are all audio, still showed "Download
// video" and "Video, no sound" beside the two that can work. Tapping either sends a video download the server must refuse - "This link
// carries sound only, with no video to save" - so the card offered two buttons whose only possible answer was a refusal it already knew.
//
// Three claims, three proofs, all in node without a browser, on the shipped function that decides it:
//   1. a link whose formats are all audio offers neither video button;
//   2. a link that carries a picture offers both;
//   3. a plain direct file (yt-dlp calls its one format "other", and it is a picture) keeps them too.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(dir).filter((f) => /^app-2\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the card bundle is where this test expects it');
const src = fs.readFileSync(path.join(dir, bundle), 'utf8');

const fnSrc = src.match(/function actionsFor686\(info\) \{[\s\S]*?\n  \}/);
assert.ok(fnSrc, 'the card decides which buttons a link can use in one function');
const actionsFor = new Function(fnSrc[0] + ' return actionsFor686;')();

const song = actionsFor({ formats: [{ id: 'a1', ext: 'm4a', kind: 'audio', size: 2566632 }, { id: 'a2', ext: 'm4a', kind: 'audio', size: 4277720 }] });
assert.equal(song.video, false, 'a song offers no "Download video": ' + JSON.stringify(song));
assert.equal(song.muted, false, 'and no "Video, no sound": ' + JSON.stringify(song));
assert.equal(song.audio, true, 'while the two sound buttons stay: ' + JSON.stringify(song));

const clip = actionsFor({ formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, size: 12582912 }] });
assert.equal(clip.video, true, 'a clip with a picture offers "Download video"');
assert.equal(clip.muted, true, 'and "Video, no sound"');

const direct = actionsFor({ formats: [{ id: 'mp4', ext: 'mp4', kind: 'other', height: null, size: null }] });
assert.equal(direct.video, true, 'a direct file is a picture even though yt-dlp calls its format "other"');
assert.equal(direct.muted, true, 'so it keeps the sound-stripped download too');

assert.match(src, /actionsPaint686\(\);/, 'and the card paints the buttons from that answer when the link is read');
assert.match(src, /dlVideoBtn"\)\.disabled = !a686\.video/, 'the video button is disabled when there is no picture');
assert.match(src, /dlMutedBtn"\)\.disabled = !a686\.muted/, 'and so is the sound-stripped one');

console.log('ok - a link with no picture does not offer the video buttons, and a link with one keeps them');
