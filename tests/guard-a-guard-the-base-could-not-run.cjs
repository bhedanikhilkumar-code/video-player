// GUARD-BUDGET: 60 s
// Round 16049 (w13), from w4's 16191: a landing stopped on round12857's browser guard, which is red on a clean base on a box with no network.
// The base measurement kills it at its budget, so it read as caused-and-unmeasurable, and the landing took the blame for a guard it never touched.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def guard_existed_at_base(root, base, rel):'), 'the base is asked whether it carries the guard at all');
assert.ok(src.includes('_holes_at_base = [g for g in _unknown if guard_existed_at_base(root, args.base, g)]'),
  'a guard the base has and could not run is a hole in the sample');
assert.ok(src.includes('if _new:'), 'a guard the base does not have is new, and a new guard that fails is the landing\u0027s');
assert.ok(src.includes('that is a hole in this sample, not this landing'), 'and a hole is named rather than blamed');

const probe = `
import io, sys
sys.path.insert(0, 'scripts')
import land

# The rule is driven through the real function, on a real base: a guard that exists at the base is a hole, one that does not is new.
base = land.subprocess.run(['git', 'rev-parse', 'origin/main'], capture_output=True, text=True).stdout.strip()
assert base, 'this probe needs a base to ask about'
assert land.base_could_not_run_is_read() is True, 'the rule is read from its fixture'
assert land.guard_existed_at_base('.', base, 'scripts/land.py') is True, 'a file the base has is a hole when it cannot be run'
assert land.guard_existed_at_base('.', base, 'tests/guard-that-does-not-exist-anywhere.cjs') is False, 'a file the base does not have is new'
assert land.guard_existed_at_base('.', '', 'scripts/land.py') is False, 'no base, no answer'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a guard the base could not run is a hole, not the landing\u0027s');
