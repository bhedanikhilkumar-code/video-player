// Round 15021 (downloader): a button is only turned off for a reason the answer really gives.
//
// Rounds 14913, 15013 and 15016 turn buttons off when the answer says the link has no picture or no sound, and say why on a visible line.
// That makes the reason a claim, so it has to be true in every shape the answer comes in - including the shape where it says nothing. A
// link whose answer carries no formats at all left picture false, so the card disabled "Download video" and told the person "This link
// carries sound only", which the answer never said. Measured on this card (browser, stubbed API, 2026-12-27): formats: [] disabled the
// two video buttons and showed that sentence.
//
// Four claims, four proofs, in node without a browser:
//   1. a silent picture turns the sound controls off, with the no-sound reason;
//   2. a picture with sound turns nothing off, and says nothing;
//   3. a sound-only link turns the video controls off, with the no-picture reason;
//   4. an answer that does not say - no formats, or a format with no kind - turns nothing off and says nothing, because "not known" is
//      not "does not have it".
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

const silent = actionsFor({ formats: [{ kind: 'video', height: 1080 }] });
assert.equal(silent.sound, false, 'a silent picture turns the sound controls off: ' + JSON.stringify(silent));
assert.equal(silent.video, true, 'and keeps the picture ones');
assert.equal(silent.known, true, 'and it knows why');

const full = actionsFor({ formats: [{ kind: 'video+audio', height: 720 }] });
assert.deepEqual([full.video, full.sound, full.known], [true, true, true], 'a picture with sound turns nothing off');

const song = actionsFor({ formats: [{ kind: 'audio', ext: 'm4a' }] });
assert.deepEqual([song.video, song.sound, song.known], [false, true, true], 'a sound-only link turns the video controls off');

const empty = actionsFor({ formats: [] });
assert.deepEqual([empty.video, empty.muted, empty.sound, empty.audio, empty.known], [true, true, true, true, false],
  'an answer with no formats turns nothing off, and does not claim to know: ' + JSON.stringify(empty));

const noKind = actionsFor({ formats: [{ ext: 'mp4' }, { ext: 'm4a' }] });
assert.deepEqual([noKind.video, noKind.sound, noKind.known], [true, true, true], 'a format with no kind is not a silent one: ' + JSON.stringify(noKind));

assert.match(card, /hint151\.textContent = a686\.known \?/, 'the visible line only speaks when the answer knows');

console.log('ok - a button is only turned off for a reason the answer really gives, and an answer that says nothing turns nothing off');
