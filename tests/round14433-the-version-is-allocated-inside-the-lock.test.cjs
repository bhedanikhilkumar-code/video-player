// Round W13VNUM (w13): a version allocated before the lock is a version allocated against the base, not against main. Two
// lanes that prep on one base derive the same number, the first claim wins, and the second round refuses and is run again -
// and main's own history shows the worse case: 14405 carried 92.0.0 at 00:46, 14269 carried 91.6.0 at 00:55, 14400 carried
// 91.9.0 at 01:02, because the tag follows package.json and the allocation happened outside the lock.
//
// The allocation is inside the lock now, before the check that the version is free and before the commit that carries it.
// This guard drives the order in the source and the one decision the function makes, because a version is a claim on a ref:
// what has to hold is WHEN the claim is taken, not what a stub returns for it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');
const source = fs.readFileSync(LAND, 'utf8');

// 1. the order: the lock is ours, then the number is allocated, then it is checked, then the commit carries it
const lockAt = source.indexOf('_late = take_lock(');
const allocAt = source.indexOf('_allocated, _how = allocate_version_if_needed(');
const checkAt = source.indexOf('check_version_free(tok, root, args.files, base=args.base)');
assert.ok(lockAt > 0, 'the landing takes the lock late for the serial half');
assert.ok(allocAt > lockAt, 'the version is allocated after the lock, not before it (' + allocAt + ' vs ' + lockAt + ')');
assert.ok(checkAt > allocAt, 'and before the check that it is free (' + checkAt + ' vs ' + allocAt + ')');

// 2. nothing allocates before the lock: the block that reads the number a ref names must not claim one
const early = source.slice(source.indexOf('if _number:'), source.indexOf('def _keep_ledger_row('));
assert.equal(/allocate_version_if_needed\(/.test(early), false,
  'the early block only reads the version a ref names; it does not allocate one');
assert.match(early, /version_for_number\(root, _number\)/, 'and that read is still there');

// 3. the tree still gets the number: the write happens where the commit is built, after any re-apply
assert.match(source, /_versioned = put_version_in_tree\(root, args\.base\)/,
  'the allocated number is written into the tree the commit is built from');

// 4. and the function itself still refuses to allocate for a round that carries no app code
function drive(body) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'versionlock-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
}

const got = drive(`
calls = []
m.claim_version = lambda *a, **k: calls.append(a) or '99.9'
print(json.dumps({
  "named": m.allocate_version_if_needed("tok", ".", 1, "w13", ["index.html"], "98.0"),
  "none": m.allocate_version_if_needed("tok", ".", 1, "w13", ["docs/lane-notes.md"], None),
  "no_number": m.allocate_version_if_needed("tok", ".", None, "w13", ["index.html"], None),
  "calls": len(calls),
}))
`);
assert.deepEqual(got.named, ['98.0', 'named'], 'a version a ref names is used as it is (' + JSON.stringify(got) + ')');
assert.deepEqual(got.none, [null, 'none'], 'a round with no app code allocates nothing (' + JSON.stringify(got) + ')');
assert.deepEqual(got.no_number, [null, 'none'], 'a call with no round number allocates nothing (' + JSON.stringify(got) + ')');
assert.equal(got.calls, 0, 'and none of those three claims a version ref (' + JSON.stringify(got) + ')');

console.log('ok: the version is allocated with the lock ours, before the check and the commit that carries it');
