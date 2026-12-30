// GUARD-BUDGET: 30 s
// Round w13, from main and w6's 14890: the prep builds on the lander's VP_BASE, and the place a lane reads says so.
//
// w6's 14890 was re-applied from HEAD, and the module described a tree that was not the one being committed. The landing
// knew the base and handed it over in VP_BASE; nothing a lane reads said the prep must reset to it and build from it. This
// asks what a lane is told before it writes its prep: the lane notes carry the contract, and so does the --prep help, where
// a lane meets it in the tool it is calling.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const notes = fs.readFileSync(path.join(ROOT, 'docs', 'lane-notes.md'), 'utf8');
const land = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');

assert.match(notes, /VP_BASE/,
  'the lane notes must say the prep is handed the lander\'s base in VP_BASE');
assert.match(notes, /git reset --hard "\$VP_BASE"/,
  'the lane notes must show the reset a prep starts with');
assert.match(notes, /TREE="\$VP_BASE"/,
  'the lane notes must say the tree a prep builds from is the base, not HEAD');
assert.match(notes, /idempoten/i,
  'the lane notes must say a prep runs more than once');

// The block is found by its own add_argument and closed at the NEXT add_argument, not by looking for '--repo-dir': that
// string appears earlier in the file (a subprocess call names it), so the slice ran backwards, came back empty, and the guard
// reported "the --prep option must still be there" about a help that was there and said everything it should. A guard that
// finds its subject by a neighbour's position breaks the moment the neighbour moves anywhere else in the file.
const prepStart = land.indexOf("ap.add_argument('--prep'");
assert.ok(prepStart > 0, 'the --prep option must still be there');
const prepNext = land.indexOf('ap.add_argument(', prepStart + 1);
const prepHelp = land.slice(prepStart, prepNext > prepStart ? prepNext : prepStart + 4000);
assert.match(prepHelp, /VP_BASE/, 'the --prep help must name VP_BASE');
assert.match(prepHelp, /TREE="\$VP_BASE"/,
  'the --prep help must say the prep builds from the base it was handed, not from HEAD - the mistake w6\'s 14890 made');

console.log('ok - the prep contract is written where a lane reads it');
