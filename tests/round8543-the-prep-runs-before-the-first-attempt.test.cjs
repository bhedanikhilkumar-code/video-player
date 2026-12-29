#!/usr/bin/env node
// Round 8543 (worker 4, from worker 6's 8834). A lane prepped by hand, main moved, and land.py refused with "the patch does
// not declare the base hash of app-1.9f5f027003.js" - the module named the bundle from the lane's own prep run while the tree
// carried the one main now has. The refusal was correct and unavoidable, because the prep only ever ran on a conflict: the
// first attempt used whatever --base and --patch the command line named.
//
// So the prep runs before the first attempt too, and the base and plan it prints are the ones the landing uses.
//
// Shape assertions, and the round says so: proving the ordering needs a live bundle landing. What is checked is that the prep
// runs before the first preflight, that its printed base replaces the command line's, and that a prep which fails stops the
// landing rather than falling through to the stale plan.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

const prepAt = src.indexOf('running --prep before the first attempt');
// Round 8573: this used to anchor on the whole call, `preflight(root, args.base, args.patch, touched, args.markers)`, so round
// 8570's change to the argument list - a base hash is now asked for the files a landing writes, not every dirty file - took the
// anchor away and this guard went red on main for a reason that had nothing to do with what it checks. The call's prefix is the
// subject here: that a preflight runs before the lock and after the prep. The arguments are somebody else's assertion.
const firstPreflight = src.search(/preflight\(root, args\.base,/);
assert.ok(prepAt > 0, 'the first-attempt prep exists');
assert.ok(firstPreflight > 0, 'the first preflight exists');
assert.ok(prepAt < firstPreflight, 'and the prep runs before it');

const block = src.slice(prepAt, firstPreflight);
assert.match(block, /args\.base = plan_first\['base'\]/, 'the base comes from the prep, not the command line');
assert.match(block, /args\.files = plan_first\['files'\]/, 'and so does the file list');
assert.match(block, /if prep_first\.returncode != 0:/, 'a failed prep stops the landing');
assert.match(block, /stop\(5,/, 'with a stop rather than a fall-through to the stale plan');
const guardAt = src.indexOf('if args.prep and not args.check_only:');
assert.ok(guardAt > 0 && guardAt < prepAt, 'check-only skips the prep, since it commits nothing');

const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
const plan = py('land.parse_prep_output("base ' + 'a'.repeat(40) + '\\nfiles index.html\\ndelete old.js\\npatch /tmp/m.py\\n")');
assert.equal(plan.base, 'a'.repeat(40), 'the base line parses');
assert.deepEqual(plan.files, ['index.html'], 'the files line parses');
assert.deepEqual(plan.delete, ['old.js'], 'the delete line parses');
assert.equal(plan.patch, '/tmp/m.py', 'the patch line parses');

console.log('round8543: the prep runs before the first attempt, and its plan is the one the landing uses');
