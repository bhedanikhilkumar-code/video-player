// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('def a_dirty_pr_with_no_conflict_reapplies('), 'the rule has a name');
assert.ok(src.includes("('stale-base' if _dirty_stale else _built)"), 'and the merge asks with a stale base so the rule says retry');
const probe = `
import sys
sys.path.insert(0, 'scripts')
import land
f = land.a_dirty_pr_with_no_conflict_reapplies
assert f('dirty', [], 3) is True, 'dirty with no conflicting file is a stale base'
assert f('dirty', ['index.html'], 3) is False, 'a real conflict is not a stale base'
assert f('clean', [], 3) is False, 'a clean pull request is not re-applied'
assert f('dirty', [], 0) is False, 'no attempts left means no re-apply'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a dirty pull request with no conflict is re-applied');
