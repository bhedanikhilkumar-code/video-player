#!/usr/bin/env node
// Round 8541 (worker 4, from worker 12 through main). The prep contract in docs/lane-notes/w11.md told a bundle round to
// re-apply, relink and print four lines. It did not say four things that each cost a lane a failed attempt: a stale
// untracked bundle trips check-bundles, a deleted bundle needs a WHOLEFILE line saying "absent", the deleted path goes in
// --delete rather than --files, and a bundle landing does not fit one shell call.
//
// Two of those are refusals that name something other than their cause, which is exactly what a contract is for.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'w11.md'), 'utf8');
const section = doc.slice(doc.indexOf('### The prep contract a bundle round needs'), doc.indexOf('## Round 9838'));
assert.ok(section.length > 500, 'the prep contract section is there');

for (const [needle, why] of [
  ['remove every bundle `index.html` does not name', 'a stale untracked bundle is named as something to delete'],
  ['absent', 'the WHOLEFILE form for a deleted bundle is written down'],
  ['`--delete`, not in `--files`', 'the deleted path goes in the right argument'],
  ['does not fit one shell call', 'and the wall is stated, with what to do when a call is killed'],
]) {
  assert.ok(section.indexOf(needle) >= 0, why + ': ' + needle);
}

// The reasons, not only the rules: a refusal that names something other than its cause is the point.
assert.match(section, /does not name it/, 'the check-bundles refusal is quoted');
assert.match(section, /not authored by any patch script/, 'and so is the removed-line refusal');

console.log('round8541: the prep contract names the four bundle traps and the refusals that hide them');
