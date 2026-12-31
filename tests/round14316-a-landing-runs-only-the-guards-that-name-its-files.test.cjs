// Round w13e: --guards-subset - a landing runs only the guards whose source names a file it touches.
//
// w3's app round took 145 s against a 120 s shell: gate 27.6 s + 24 sampled guards 61 s + tests ~50 s, so it never
// reached its merge. w21 ran only the 7 guards that named its own files and landed inside 120 s. The rotation that a
// landing also runs - guards chosen by sha1 so a landing proves something about files it did not touch - belongs to a
// sweep of its own; a landing that cannot finish proves nothing.
//
// Driven against the landed copy of scripts/land.py: the decision is a function, so the guard asks it directly rather
// than through a 60 s landing.
//
// Shown able to fail, by name: with the base's land.py, sample_guards has no subset argument and assertion 1 raises
// TypeError; with subset returning the capped rotation again, assertion 2 reports 6 chosen instead of every name match.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = execFileSync('python3', ['-c', `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

cands = [('p%d' % i, 't%d.cjs' % i, 'names docs/x.md') for i in range(25)]
full = m.sample_guards(cands, ['docs/x.md'], limit=6, seed='s')
sub = m.sample_guards(cands, ['docs/x.md'], limit=6, seed='s', subset=True)

print(json.dumps({
  'full_chosen': len(full[0]), 'full_rotated': len(full[2]), 'full_left': len(full[3]),
  'sub_chosen': len(sub[0]), 'sub_rotated': len(sub[2]), 'sub_left': len(sub[3]),
}))
`], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }), timeout: 25000 });
const r = JSON.parse(out.trim().split('\n').pop());

// 1. the rotation exists on the default path - this is what --guards-subset turns off, and it is not broken by the flag
assert.ok(r.full_rotated > 0, 'the default path still rotates guards in: ' + JSON.stringify(r.full_rotated));
assert.ok(r.full_left > 0, 'and leaves some out: ' + JSON.stringify(r.full_left));

// 2. with the subset, every guard that names the file runs and none is left out
assert.equal(r.sub_chosen, 25, 'the subset runs every candidate that names the file: ' + JSON.stringify(r.sub_chosen));
assert.equal(r.sub_rotated, 0, 'and rotates none in: ' + JSON.stringify(r.sub_rotated));
assert.equal(r.sub_left, 0, 'and leaves none out: ' + JSON.stringify(r.sub_left));

// 3. and the landing asks for it. These are source checks and they say so: the behaviour they guard is asserted above,
// and the wiring is what cannot be driven without a whole landing. The switch is module-level so the call that runs the
// sample keeps the shape another guard reads it by (round 8556 pins that line).
const src = require('node:fs').readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(src, /add_argument\('--guards-subset'/, 'the flag exists');
assert.match(src, /globals\(\)\['_GUARDS_SUBSET'\] = bool\(getattr\(args, 'guards_subset', False\)\)/, 'main sets the switch from the flag');
assert.match(src, /subset = _GUARDS_SUBSET if subset is None else subset/, 'and the sample reads the switch');
console.log('PASS --guards-subset runs only the guards that name the landing\'s files, and the rotation is unchanged without it');
