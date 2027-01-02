// GUARD-BUDGET: 60 s
// Round 155xx (w13), from main and w24's four PRs: a 405 from the merge API carries its reason in the body, and every one was read as a
// conflict - so the pull request was closed and the lane opened a new one that met the same 405.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes("_said = merge_refusal_decision(root, _detail, bool(args.prep), 2)"),
  'the refusal body must be read and must be able to decide before the pull request state does');
assert.ok(src.includes('_detail = http_detail(e)'), 'the body GitHub sent with the refusal is what is read');
assert.ok(src.includes("_rule_fixture(root, 'merge-refusal.py')"), 'the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os
spec = importlib.util.spec_from_file_location('mr', os.path.join('tests', 'fixtures', 'merge-refusal.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert m.refusal_decision('Base branch was modified. Review and try the merge again.', True, 2) == 'retry', 'a base that moved is a retry'
assert m.refusal_decision('Pull Request is not mergeable', True, 2) == 'retry', 'a conflict is a retry when there is a prep'
assert m.refusal_decision('Pull Request is not mergeable', False, 2) == 'stop', 'no prep cannot re-apply'
assert m.refusal_decision('Base branch was modified', True, 0) == 'stop', 'no attempts left is a stop, not a spin'
assert m.refusal_decision('Required status check is pending', True, 2) == 'wait', 'a pending check is a wait'
assert m.refusal_decision('something else entirely', True, 2) == '', 'anything else leaves the decision to the pull request state'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the refusal body says which refusal it is');
