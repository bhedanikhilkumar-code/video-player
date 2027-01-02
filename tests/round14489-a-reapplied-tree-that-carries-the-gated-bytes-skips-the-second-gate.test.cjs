// Round w13c2 (w13), from main and the fleet's lost attempts: a split landing gates and tests outside the lock, takes the
// lock, re-applies onto the tip it now holds - and then ran the round's tests AND the whole gate again inside the lock.
// That is the window w14 lost twenty attempts to and w12 lost eight checkpoints to. What the test proved is the bytes, not
// the commit: if the re-applied tree carries the same bytes, the result still stands and only the push and the merge are left.
//
// The comparison is proven on a real tree, and the order is read from the source: the bytes are recorded before the re-apply,
// the comparison decides before the second test or gate can run.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clocker-'));
const run = path.join(dir, 'run.py');
fs.writeFileSync(run, `
import importlib.util, json, os, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
d = sys.argv[1]
out = {}
out['gated'] = m.tree_hashes(d, ['a.js', 'b.js', 'gone.js'], delete=['gone.js'])
out['same'] = m.same_bytes(out['gated'], m.tree_hashes(d, ['a.js', 'b.js', 'gone.js'], delete=['gone.js']))
with open(os.path.join(d, 'b.js'), 'w') as fh:
    fh.write('changed\\n')
out['changed'] = m.same_bytes(out['gated'], m.tree_hashes(d, ['a.js', 'b.js', 'gone.js'], delete=['gone.js']))
out['absent_recorded'] = out['gated']['gone.js']
out['missing_file'] = m.tree_hashes(d, ['nope.js'])
out['added_path'] = m.same_bytes(out['gated'], dict(out['gated'], **{'c.js': 'x'}))
out['empty'] = m.same_bytes({}, out['gated'])
print(json.dumps(out))
`);
fs.writeFileSync(path.join(dir, 'a.js'), 'a\n');
fs.writeFileSync(path.join(dir, 'b.js'), 'b\n');
const out = JSON.parse(execFileSync('python3', [run, dir], { cwd: root, encoding: 'utf8',
  env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());

assert.equal(out.same, true, 'the same tree is the same bytes: ' + JSON.stringify(out.same));
assert.equal(out.changed, false, 'one changed file is a difference');
assert.equal(out.absent_recorded, 'absent', 'a deleted path is recorded as absent, not left out');
assert.equal(out.missing_file['nope.js'], 'missing', 'a file that is not there is named as missing');
assert.equal(out.added_path, false, 'a path in one list and not the other is a difference');
assert.equal(out.empty, false, 'nothing recorded is not a proof of anything');

// the order: record before the re-apply, compare before the second test and gate
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const record = src.indexOf("globals()['_GATED_BYTES'] = tree_hashes(root, args.files, args.delete)");
const reprep = src.indexOf('outcome, spent = reprep_if_base_moved(');
const compare = src.indexOf("if outcome == 're-prepped' and same_bytes(_gated_bytes, tree_hashes(root, args.files, args.delete)):");
const secondTest = src.indexOf('verdict, failed, test_seconds, out = run_tests_inside_lock(');
const secondGate = src.indexOf("gate_tree(root, args.base, flags, gate_patches(args), env, 'the re-prepped tree'");
assert.ok(record > 0 && reprep > record, 'the gated bytes are recorded before the re-apply');
assert.ok(compare > reprep, 'and the comparison is made after it');
assert.ok(secondTest > compare && secondGate > compare, 'so the second test and the second gate sit behind the comparison');
assert.match(src.slice(compare, secondTest), /carries the same .* proved, byte for byte/, 'and it says so when it skips them');

console.log('PASS a re-applied tree that carries the gated bytes skips the second test and the second gate');
