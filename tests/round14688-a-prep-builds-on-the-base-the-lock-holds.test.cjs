// Round 14688 (lane w13), from w17 and main: land.py hands a prep and a --reapply script VP_BASE, set to the base the
// lock holds. A prep that fetches its own origin/main builds on a base that moves under it, and the landing then aborts
// "the base the gate proved ... went behind". The contract is worth nothing if nobody knows it, so it is in the help text
// where a prep author reads it, and this test holds the sentence there.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

// the help a prep author reads names the variable and what it holds
//
// Round 16634 (w4): this held one exact sentence ("VP_BASE is set to the base the lock holds"). Round 155xx rewrote the
// paragraph to say the same thing about a tip read from the API - "the base it will commit on" - and the guard went red on
// help that still tells a prep author everything it must know. It now holds the two claims rather than the wording: the
// variable carries the base the landing will commit on, and a prep must not build from a base it fetched itself.
const help = execFileSync('python3', ['scripts/land.py', '--help'], { cwd: root, encoding: 'utf8' });
assert.ok(help.includes('VP_BASE'), 'the landing help names VP_BASE');
const flat = help.replace(/\s+/g, ' ');
assert.ok(/base it will commit on in VP_BASE/.test(flat),
  'the help says VP_BASE carries the base the landing will commit on: ' + (flat.match(/[^.]*VP_BASE[^.]*\./) || [''])[0]);
assert.ok(/never from a base it fetched itself/.test(flat),
  'the help says a prep must not build on a base it fetched itself, which is the failure this round is about: '
  + (flat.match(/[^.]*fetched[^.]*\./) || [''])[0]);

// and the landing really sets it for the prep it runs
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(source.includes("env['VP_BASE']") || source.includes("'VP_BASE':"),
  'the landing puts VP_BASE in the environment it hands a prep');

console.log('PASS a prep is told the base the lock holds');
