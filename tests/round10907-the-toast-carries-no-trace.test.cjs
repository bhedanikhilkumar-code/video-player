// Round 10907 (w15): the toast carries no debug trace.
//
// The shipped bundle kept an instrument that, on every note, ran document.querySelectorAll('#vpToast'), mapped each hit's
// class and text into a fresh object and pushed it onto window.__p9385 - an array nothing ever clears, so it grew for the
// whole session. This reads the bundle and refuses the trace.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
const bundles = fs.readdirSync(dir).filter((f) => /^app-1\..*\.js$/.test(f));
assert.strictEqual(bundles.length, 1, 'expected one app-1 bundle, found ' + JSON.stringify(bundles));
const src = fs.readFileSync(path.join(dir, bundles[0]), 'utf8');

const hits = (src.match(/__p9385/g) || []).length;
assert.strictEqual(hits, 0, 'the toast still carries the debug trace __p9385 (' + hits + ' reference(s) in ' + bundles[0] + ')');
assert.ok(src.indexOf("k: 'TEXTSET2'") < 0, 'the TEXTSET2 trace record is still in the bundle');

console.log('PASS round10907: no __p9385 trace in ' + bundles[0]);
