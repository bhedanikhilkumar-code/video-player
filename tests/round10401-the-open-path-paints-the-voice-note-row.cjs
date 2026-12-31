// Round 10401: the video-open path paints the voice-note row.
//
// A source-shape guard, deliberately: the browser guard that measures what a person sees (the play button readable 600 ms
// after an open, shorter than the 2500 ms interval) follows as its own round, because a bundle landing has to fit the
// landing tool's per-call ceiling and this fix should not wait a wake for it. What this guard holds is the shape the fix
// gives the source: the open path calls the row's paint hook, the row's module exposes it, and the interval that was
// catching the row late is still there as the net it always was.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const bundles = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
assert.equal(bundles.length, 1, 'exactly one app-1 bundle: ' + JSON.stringify(bundles));
const src = fs.readFileSync(path.join(root, bundles[0]), 'utf8');

// the row's module exposes its own paint, so the open path does not have to reach into the closure
assert.ok(src.indexOf('window.__vpVnotePaint294 = function () { try { paint294(); } catch (e) {} };') >= 0,
  'the voice-note row exposes its paint as window.__vpVnotePaint294');

// the open path: the line that sets curId for a new video, then the paints it calls
const openLine = 'curId = id; curTime = startSec || 0;';
const at = src.indexOf(openLine);
assert.ok(at > 0, 'the open path that sets curId is in the bundle');
const openBlock = src.slice(at, at + 4000);
assert.ok(openBlock.indexOf('if (typeof window.__vpVnotePaint294 === "function") window.__vpVnotePaint294();') >= 0,
  'the open path calls the voice-note paint, so the row is right as soon as the video opens');
assert.ok(openBlock.indexOf('if (typeof renderMarks === "function") renderMarks();') >= 0,
  'the open path is still the one that paints the moments list: ' + JSON.stringify(openBlock.slice(0, 200)));

// the net stays: the interval that used to be the only paint is still there, doing what it did
assert.ok(src.indexOf('setInterval(function () { if (!rec) paint294(); }, 2500);') >= 0,
  'the 2500 ms net is still in place rather than replaced');

console.log('PASS the open path paints the voice-note row');
