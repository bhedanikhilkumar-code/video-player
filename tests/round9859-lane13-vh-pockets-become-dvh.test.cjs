// Run with: node tests/round9859-lane13-vh-pockets-become-dvh.test.cjs
//
// Round 9859 (lane 13): the vh pockets that run past a phone's visible area are dvh now.
//
// On a phone vh resolves to the large viewport, so a box sized in vh runs past the bottom of the screen whenever the
// URL bar is showing. A headless browser has no URL bar, so vh and dvh are the same number there and no browser test
// can tell them apart: this is a source pin, and it says so. It reads index.html and the script index.html names
// (never a filename, which a relink changes) and checks both directions - the old forms are gone, the new ones are
// there, and the two landscape full-screen rules still say 100vh, which is the one place vh is right.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = [...html.matchAll(/src="(app-\d+\.[0-9a-f]{10}\.js)"/g)].map(m => m[1]);
let car = '';
for (const f of named) {
  const t = fs.readFileSync(path.join(root, f), 'utf8');
  if (t.includes('car-with-video432')) car = t;
}
assert.ok(car, 'the script carrying car mode is named by index.html');

const gone = [
  ['index.html .lp-video 60vh', html, 'max-height: 60vh'],
  ['index.html view-mode 60vh', html, '#lpVideo.lp-view{max-height:60vh}'],
  ['index.html gallery 70vh', html, 'max-height:70vh'],
  ['index.html gallery 48vh', html, 'max-height:48vh'],
  ['car mode 30vh', car, '30vh'],
];
for (const [what, text, needle] of gone) {
  assert.equal(text.includes(needle), false, what + ' is still there (' + needle + ')');
}
const there = [
  ['index.html .lp-video dvh', html, 'max-height: 60dvh'],
  ['index.html view-mode dvh', html, '#lpVideo.lp-view{max-height:60dvh}'],
  ['index.html gallery 70dvh', html, 'max-height:70dvh'],
  ['index.html gallery 48dvh', html, 'max-height:48dvh'],
  // Round 13868 (lane 13): two panels added after this pin took their height in vh again - the sections dialog and the bin
  // panel - so the pin names them now, and the negative list above catches any new pocket the same way.
  ['index.html sections dialog 70dvh', html, 'max-height: 70dvh; }'],
  ['index.html sections list 70dvh', html, 'max-height: calc(70dvh - 56px)'],
  ['index.html bin panel 70dvh', html, '#binPanel{max-height:70dvh'],
  ['car mode clamp dvh', car, 'clamp(96px,30dvh,140px)'],
  // Round 13868 (lane 13): the padding gained a safe-area right inset since this pin was written, so the needle names the
  // rule as it is now - still dvh, which is what this pin is about.
  ['car mode padding dvh', car, 'padding:calc(30dvh + 8px) max(10px,env(safe-area-inset-right)) 0'],
  ['car mode content dvh', car, 'calc(100dvh - 30dvh - 10px)'],
];
for (const [what, text, needle] of there) {
  assert.ok(text.includes(needle), what + ' is missing (' + needle + ')');
}
const stages = (html.match(/height:100vh/g) || []).length;
assert.equal(stages, 2, 'the two landscape full-screen rules still take the whole screen in vh, found ' + stages);

console.log('PASS the vh pockets are dvh: the old forms are gone, the new ones are present, and the two landscape ' +
  'full-screen rules still say 100vh. Source pin - a browser cannot tell vh from dvh.');
