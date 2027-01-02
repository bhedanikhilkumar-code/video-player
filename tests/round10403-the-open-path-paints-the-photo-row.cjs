// Round 10403: the video-open path paints the photo-note row too.
//
// Measured on the tree before this fix: open a video that has a photo note, then open one that has none, and the row keeps
// saying "Replace the photo note" with the view and delete buttons showing for up to 1500 ms - the same late paint the
// voice-note row had, from a row that is only repainted by a 1500 ms interval. Nothing is lost by it (a tap inside the
// window acts on the video that is open, and the other video's photo stays in the store, measured), but the row tells the
// person the wrong thing about the video in front of them.
//
// A source-shape guard, and the browser guard follows as its own round for the same reason round 10401 gave: a bundle
// landing has to fit the landing tool's per-call ceiling. What this holds is the shape: the row exposes its paint, the open
// path calls it, and the interval that was catching it late is still there.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const bundles = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
assert.equal(bundles.length, 1, 'exactly one app-1 bundle: ' + JSON.stringify(bundles));
const src = fs.readFileSync(path.join(root, bundles[0]), 'utf8');

assert.ok(src.indexOf('window.__vpPhotoPaint298 = paint298p;') >= 0,
  'the photo-note row exposes its paint as window.__vpPhotoPaint298');

const at = src.indexOf('curId = id; curTime = startSec || 0;');
assert.ok(at > 0, 'the open path that sets curId is in the bundle');
const openBlock = src.slice(at, at + 4000);
assert.ok(openBlock.indexOf('if (typeof window.__vpPhotoPaint298 === "function") window.__vpPhotoPaint298();') >= 0,
  'the open path calls the photo-note paint, so the row is right as soon as the video opens');
assert.ok(openBlock.indexOf('if (typeof window.__vpVnotePaint294 === "function") window.__vpVnotePaint294();') >= 0,
  'the open path still paints the voice-note row: ' + JSON.stringify(openBlock.slice(0, 200)));

assert.ok(src.indexOf('setInterval(function () { if (curId !== lastPaintId) paint298p(); }, 1500);') >= 0,
  'the 1500 ms net is still in place rather than replaced');

console.log('PASS the open path paints the photo-note row');
