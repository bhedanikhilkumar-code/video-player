// GUARD-BUDGET: 60 s
// Round 16026 (w13), from main and w4's 16051: a re-apply pushes the same branch again, and every attempt opened another pull request -
// the reuse path only ran after a failed create, so three attempts left three open PRs on one branch and the merge fought each of them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def pull_reuse_decision(root, open_pulls, branch):'),
  'a landing must decide whether this branch already has a pull request before it creates one');
const reuseAt = src.indexOf('_reused = pull_reuse_decision(root, _open, args.branch)');
const createAt = src.indexOf('for pause in (PR_RETRY_PAUSES if pull is None else ()):');
assert.ok(reuseAt > 0, 'the open pull requests for this branch are looked for before the create');
assert.ok(createAt > reuseAt, 'and the create runs only when that found nothing');
assert.ok(src.includes("if x.get('head', {}).get('ref') == args.branch"),
  'the lookup is by head ref, so another lane\'s pull request is never adopted');
assert.ok(src.includes("land: reusing the open PR #%s for %s instead of opening another one"),
  'and the lane is told which pull request it is using');
assert.ok(src.includes("_rule_fixture(root, 'pull-reuse.py')"), 'the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os, sys
sys.path.insert(0, 'scripts')
import land
spec = importlib.util.spec_from_file_location('pr', os.path.join('tests', 'fixtures', 'pull-reuse.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
mine = {'number': 7829, 'head': {'ref': 'w13/round-16026'}}
other = {'number': 7830, 'head': {'ref': 'w4/round-16051'}}
assert m.reusable([mine], 'w13/round-16026') is mine, 'the open PR on this branch is this round\\'s PR'
assert m.reusable([other], 'w13/round-16026') is None, 'another lane\\'s PR is never adopted'
assert m.reusable([other, mine], 'w13/round-16026') is mine, 'and it is found past another lane\\'s'
assert m.reusable([], 'w13/round-16026') is None, 'no open PR means create one'
assert m.reusable([mine], '') is None, 'an empty branch matches nothing'
assert m.reusable([{'number': 1}], 'w13/round-16026') is None, 'a PR with no head ref matches nothing'
assert land.pull_reuse_decision('.', [mine], 'w13/round-16026') == mine, 'land.py asks the rule'
assert land.pull_reuse_decision('.', [other], 'w13/round-16026') is None, 'and takes its refusal'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - an open pull request is reused');
