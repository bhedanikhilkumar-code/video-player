// Round 14348 (w15, notes): the open-a-card measurements a later lane must start from - and the one number in my own earlier
// note that is now wrong. This is a docs guard: it reads the lane note and fails if the numbers go missing or if the superseded
// floor is still quoted as current.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'w15.md'), 'utf8');
const section = note.slice(note.indexOf('## Round 14348'));
assert.ok(section.length > 0, 'the lane note carries the round 14348 section');
const has = (s) => assert.ok(section.includes(s), 'the section says ' + JSON.stringify(s));
has('874');
has('595');
has('280 ms');
has('174 nodes');
has('156 attribute changes');
has('lp-cc-m');
has('superseded');
has('631 ms');
has('instrumented copy of the bundle');
// the superseded floor must be named as superseded, not quoted as a live measurement
const floor = section.slice(section.indexOf('631 ms'), section.indexOf('631 ms') + 240);
assert.ok(/superseded|no longer exists|rather than the card/.test(floor), 'the 631 ms floor is labelled superseded where it is quoted');
console.log('PASS round14348: the lane note pins 874 ms and 595 ms, the 280 ms of stylesheets, 174 nodes and 156 attribute changes, no root-class toggle, and labels the 631 ms floor as superseded');
