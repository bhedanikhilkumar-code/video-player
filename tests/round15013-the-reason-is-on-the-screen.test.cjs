// Round 15013 (downloader): the reason the video buttons are off is on the screen, not only in a title.
//
// Round 14913 turned "Download video" and "Video, no sound" off for a link whose formats are all sound, and put the reason in the
// button's title and aria-disabled state. On the phone this card is made for there is no hover: a title is never shown, so the person
// met two greyed buttons and no sentence anywhere. Measured on this card (browser, stubbed API, 2026-12-27): with a SoundCloud track
// read, the only text about it was in the button attributes.
//
// Three claims, three proofs, in node without a browser:
//   1. the card owns a visible line for that reason;
//   2. the same paint that disables the buttons writes the sentence into it;
//   3. and clears it again when the link does carry a picture, so a clip is not told anything about a missing one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
// Round 15069 (w4): the page is read through the helper, as the rule round 9351 holds asks - the raw view, because this test reads markup
const html = require('./page-source.cjs').raw(dir);
const bundle = fs.readdirSync(dir).filter((f) => /^app-2\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the card bundle is where this test expects it');
const card = fs.readFileSync(path.join(dir, bundle), 'utf8');

assert.match(html, /<div class="hint" id="dlNoPicHint151"><\/div>/, 'the card owns a visible line for the reason');
const paint = card.match(/function actionsPaint686\(\) \{[\s\S]*?\n  \}/);
assert.ok(paint, 'the paint that disables the buttons is still one function');
assert.match(paint[0], /dlNoPicHint151/, 'and it is the paint that writes the reason into that line');
// Round 15069 (w4) (w4): the paint learned a third case - a sound-only link now names its own reason - so the promise the guard holds is
// that the line is empty only when there is a picture AND sound, and names the reason otherwise.
assert.match(paint[0], /hint151\.textContent = a686\.known \? \(a686\.video \? \(a686\.sound \? "" : whyNoSound/, 'the line is empty only when the video has a picture and sound, and names the reason otherwise');
assert.match(card, /TR_MSG\["This link carries sound only - there is no picture to save\."\]|"This link carries sound only - there is no picture to save\./,
  'the sentence is the one the buttons already carry');

const fnSrc = card.match(/function actionsFor686\(info\) \{[\s\S]*?\n  \}/);
const actionsFor = new Function(fnSrc[0] + ' return actionsFor686;')();
assert.equal(actionsFor({ formats: [{ kind: 'audio' }] }).video, false, 'a song has no picture, so the line has something to say');
assert.equal(actionsFor({ formats: [{ kind: 'video+audio' }] }).video, true, 'a clip has one, so the line stays empty');

console.log('ok - the reason the video buttons are off is written on the card, and cleared for a link that has a picture');
