#!/usr/bin/env node
// Round 8544 (worker 4, from main). Sixteen lanes each hold their own clone, so a change to land.py reaches a lane only when
// it happens to pull. Worker 6's 8834 spent two attempts being refused by a land.py from before round 8537 - the fix that
// would have let it land - and it only landed after checking out scripts/land.py from origin/main by hand.
//
// The landing now reads the tooling from the server and re-execs into it: one place that keeps a lane current, rather than
// sixteen habits that drift. Guarded so it happens at most once, and silent when the tooling cannot be read, because an
// offline lane should land with the copy it has rather than stop.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// It reads the real thing: the copy on main, through the fetch it would do at landing time. The source is never passed as an
// argument - it is 87 KB and argv runs out long before that - so the comparisons happen inside python.
assert.ok(py('len(land.tooling_source(' + JSON.stringify(root) + ') or "")') > 20000,
  'the tooling is read from origin/main');
assert.equal(py('land.needs_reexec(land.tooling_source(' + JSON.stringify(root) + '), '
  + 'land.tooling_source(' + JSON.stringify(root) + '))'), false, 'an identical copy does not re-exec');
assert.equal(py('land.needs_reexec("old", land.tooling_source(' + JSON.stringify(root) + '))'), true,
  'an older copy does');
assert.equal(py('land.needs_reexec("old", "")'), false, 'and a copy that could not be read is not a reason to');

// The wiring, and the guard that stops it looping.
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(src, /VP_LAND_REEXEC/, 'the re-exec is guarded by an environment variable so it cannot loop');
assert.match(src, /os\.execve\(sys\.executable/, 'and it really replaces the process rather than shelling out');
const callAt = src.indexOf('reexec_from_main(os.path.abspath(args.repo_dir');
const resumeAt = src.indexOf('if args.resume:\n        resume(args.resume)');
assert.ok(callAt > 0, 'the landing calls it');
assert.ok(callAt < resumeAt, 'before the resume path, so a resumed landing runs the same tooling');

console.log('round8544: the landing re-execs into origin/main\'s land.py, once, and silently when it cannot read it');
