// GUARD-BUDGET: 60 s
// Round 16021 (w13), from main and w2's four 405s: the branch is force-updated after a re-apply, so a refused merge is the base moving
// between that push and the merge call - and GitHub can still report the pull request clean, which the handler read as "not conflicted".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes("_decision = merge_base_decision(root, _now, _built, bool(args.prep), _MERGE_ATTEMPTS['left'])"),
  'the merge must ask whether the base it built on is still the base, immediately before it asks to merge');
assert.ok(src.includes("_built = (globals().get('_MERGE_BASE') or {}).get('base') or args.base"),
  'and it must ask about the base the commit was built on, not the one the call was given - a re-apply builds on a newer tip');
assert.ok(src.includes("globals()['_MERGE_BASE'] = {'base': base}"),
  'push_and_merge is where every commit is built, so the base it is handed is the one the merge compares main against');
assert.ok(src.includes("globals()['_MERGE_BASE_MOVED'] = _now"),
  'and a base that moved must reach the retry path the conflict handler already has');
assert.ok(src.includes('for attempt in (1, 2, 3):'),
  'the re-apply bound is three attempts: one is not enough on a main that moves every thirty seconds');
assert.ok(src.includes("merge_refusal_decision(root, _detail, bool(args.prep), _MERGE_ATTEMPTS['left'])"),
  'the refusal takes the merge\'s own attempts-left counter, not a literal');
assert.equal((src.match(/def merge_refusal_decision\(/g) || []).length, 1,
  'the refusal rule is written once - 16075\'s landing wrote it three times');
assert.equal((src.match(/^        _detail = http_detail\(e\)$/gm) || []).length, 1,
  'and the 405 body is read once, not three times');
assert.ok(src.includes("_rule_fixture(root, 'merge-base-moved.py')"),
  'the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os
spec = importlib.util.spec_from_file_location('mbm', os.path.join('tests', 'fixtures', 'merge-base-moved.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
A = 'a' * 40
B = 'b' * 40
assert m.merge_decision(A, A, True, 3) == 'merge', 'the base held still: merge'
assert m.merge_decision(B, A, True, 3) == 'retry', 'the base moved and there is a prep: re-apply and merge again'
assert m.merge_decision(B, A, False, 3) == 'stop', 'the base moved and there is no prep to re-apply with: stop'
assert m.merge_decision(B, A, True, 0) == 'stop', 'no attempts left: stop rather than spin'
assert m.merge_decision('', A, True, 3) == 'merge', 'an unreadable main is not evidence that it moved'
assert m.merge_decision(A.upper(), A, True, 3) == 'merge', 'the comparison is case-insensitive, as the shas are'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the merge reads main before it asks');
