// Round 8582 (worker 4), three sentences from main's night, all about a wall that is not a verdict:
//   w13: a killed landing is not an unlanded one - a shell wall is not a refusal, and a merge may have happened after the call died,
//        so prove it with git before re-running anything. Its note round was re-applied and merged three times.
//   w17: a hand edit to a bundle that does not parse makes the page throw before it signals boot, so a browser test sits in its boot
//        wait and reads as a slow test or a wall kill. Two runs lost to one dropped `+`. node --check first.
//   and the bundle name moves whenever any lane relinks, so a name from an hour ago is a file the page no longer loads.
//
// This is a presence check over the page, and it is labelled as one: a document cannot be tested behaviourally, so what is pinned is
// that each sentence is there with the command beside it, next to the dirty-tree line rather than in a file nobody opens.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const page = fs.readFileSync(path.join(__dirname, '..', 'docs', 'guard-discipline.md'), 'utf8');

const must = [
  [/A killed landing is not an unlanded one/, 'the killed-landing sentence'],
  [/git merge-base --is-ancestor <sha> origin\/main/, 'and the command that proves it'],
  [/A shell wall, a timeout or a dropped call is not a refusal, and a merge may have happened\s+after the call died/, 'with the reason'],
  [/A hang in the boot wait is a broken bundle first, a slow page second/, 'the broken-bundle sentence'],
  [/node --check <bundle>/, 'and the check that catches it'],
  [/sits in its boot wait for the whole harness timeout/, 'with the failure it produces'],
  [/app-1\.f9650543da\.js/, 'the bundle-glob note, naming a name that has already moved'],
];
for (const [re, what] of must) assert.match(page, re, 'the page carries ' + what);

console.log('round8582: the guard page says a wall is not a verdict, for landings and for booting a hand-edited bundle');
