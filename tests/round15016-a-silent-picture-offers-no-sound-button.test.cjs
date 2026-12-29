// Round 15016 (downloader): a link with a picture and no sound does not offer the sound buttons.
//
// Round 14913 turned the two video buttons off for a link whose formats are all sound, because the server could only refuse them. The
// mirror was left open: a silent picture - a screen recording, a stock clip, a video whose streams carry no audio track - still offered
// "Download MP3", "Audio file (no conversion)" and their queue twins, and each of those presses could only end in a refusal. Measured on
// this card (browser, stubbed API, 2026-12-27): a link whose only format is kind "video" showed all four sound controls.
//
// Three claims, three proofs, in node without a browser, on the shipped function the card and the batch already share:
//   1. a silent picture offers no sound control, and still offers the picture;
//   2. a song offers no video control, and still offers the sound;
//   3. a clip that carries both offers everything.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(dir).filter((f) => /^app-2\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the card bundle is where this test expects it');
const card = fs.readFileSync(path.join(dir, bundle), 'utf8');

const fnSrc = card.match(/function actionsFor686\(info\) \{[\s\S]*?\n  \}/);
assert.ok(fnSrc, 'the card decides which buttons a link can use in one function');
const actionsFor = new Function(fnSrc[0] + ' return actionsFor686;')();

const silent = actionsFor({ formats: [{ id: '137', ext: 'mp4', kind: 'video', height: 1080, size: 20971520 }] });
assert.equal(silent.sound, false, 'a silent picture offers no sound control: ' + JSON.stringify(silent));
assert.equal(silent.video, true, 'and still offers the picture: ' + JSON.stringify(silent));

const song = actionsFor({ formats: [{ id: 'a1', ext: 'm4a', kind: 'audio', size: 2566632 }] });
assert.equal(song.video, false, 'a song still offers no video control: ' + JSON.stringify(song));
assert.equal(song.sound, true, 'and still offers the sound: ' + JSON.stringify(song));

const both = actionsFor({ formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, size: 12582912 }] });
assert.equal(both.video, true, 'a clip with both offers the picture');
assert.equal(both.sound, true, 'and the sound');

const direct = actionsFor({ formats: [{ id: 'mp4', ext: 'mp4', kind: 'other', height: null, size: null }] });
assert.equal(direct.sound, true, 'a direct file carries its own sound, so its sound controls stay: ' + JSON.stringify(direct));
assert.equal(direct.video, true, 'and it is a picture too');

assert.match(card, /dlMp3Btn"\)\.disabled = !a686\.sound/, 'the MP3 button is disabled when there is no sound');
assert.match(card, /dlAudioBtn536"\)\.disabled = !a686\.sound/, 'and so is the keep-the-sound-as-it-is button');
assert.match(card, /dlQMp3Btn"\)\.disabled = !a686\.sound/, 'and the queue twins');
assert.match(card, /dlQAudioBtn536"\)\.disabled = !a686\.sound/, 'both of them');
assert.match(card, /This link has no sound - there is nothing to save as audio\./, 'with a sentence of its own, on the same visible line');

console.log('ok - a link with a picture and no sound offers no sound control, a song offers no video control, and a clip with both offers everything');
