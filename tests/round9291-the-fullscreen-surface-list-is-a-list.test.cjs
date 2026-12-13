// Round 9291: the overlays that must follow the video into full screen are a list, not three calls in one line.
//
// Round 9290 found the caption bar left behind in full screen because the three overlays that were carried were three
// separate calls inside the fullscreenchange line - there was no list to notice a fourth belonged on. This reads the
// source and holds the list: every overlay that lives inside the player frame and must be visible in full screen is
// named there, and adding a fifth means adding a name here too.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const listMatch = src.match(/var VP_FS_IDS = \[([^\]]*)\];/);
assert.ok(listMatch, 'the fullscreen surface list exists (var VP_FS_IDS)');
const ids = listMatch[1].split(',').map((x) => x.trim().replace(/^"|"$/g, '')).filter(Boolean);
const selMatch = src.match(/var VP_FS_SELECTORS = \[([^\]]*)\];/);
assert.ok(selMatch, 'the selector list exists (var VP_FS_SELECTORS)');
const sels = selMatch[1].split(',').map((x) => x.trim().replace(/^"|"$/g, '')).filter(Boolean);

// The four surfaces found so far, each named because it lives inside a container full screen leaves behind.
assert.ok(ids.includes('subOv314'), 'the caption bar is on the list (round 9290)');
assert.ok(ids.includes('eyeOverlay268'), 'the eye-rest overlay is on the list');
assert.ok(ids.includes('vpLimit'), 'the limit card is on the list');
assert.ok(sels.includes('.vp-lock-veil'), 'the touch-lock veil is on the list');

// And every name is a real element in the page, so a typo cannot quietly do nothing.
// Some of these are built in script rather than written as an id attribute, so the check is that the name is used
// somewhere other than the list itself.
for (const id of ids) {
  const uses = src.split('"' + id + '"').length - 1;
  assert.ok(uses >= 2, 'the list names an element the page really has: ' + id + ' (' + uses + ' use)');
}
for (const sel of sels) {
  const cls = sel.replace(/^\./, '');
  assert.ok(new RegExp('class="[^"]*\\b' + cls + '\\b').test(src) || new RegExp("className[^;]*" + cls).test(src), 'the list names a class that exists: ' + sel);
}

// The handler reads the list rather than repeating the names.
const handler = src.slice(src.indexOf('document.addEventListener("fullscreenchange"'), src.indexOf('window.vpEnterFs'));
assert.ok(/VP_FS_IDS\.forEach/.test(handler), 'the fullscreenchange handler walks the list');
assert.ok(/VP_FS_SELECTORS\.forEach/.test(handler), 'and the selector list');
assert.ok(!/vpSurfacePut\(document\.getElementById\("vpLimit"\)\)/.test(handler), 'and does not repeat a name the list already holds');

console.log('PASS the fullscreen surface list names all four overlays, every name exists, and the handler walks the list');
