// GUARD-BUDGET: 60 s
// Round 16029 (w13), from main: a landing publishes its tag seconds after its merge, so the tag check cannot see a round that merged in that
// window with the same version. Two lanes that bump alike must not both merge - a round may publish only a version strictly ahead of main's.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def version_ahead_of_tip(tok, root):'),
  'the version a round would publish must be compared with the one main carries now');
const askAt = src.indexOf('_ahead, _tree_v, _tip_v = version_ahead_of_tip(tok, root)');
const tagAt = src.indexOf("api('GET', '/repos/%s/git/ref/tags/%s' % (REPO, tag), tok=tok, quiet=True)");
assert.ok(askAt > 0, 'the question is asked in the version check');
assert.ok(tagAt > askAt, 'and it is asked before the tag lookup, which cannot see a merge whose tag is not out yet');
assert.ok(src.includes('if not _ahead:'), 'a version that is not ahead stops the landing');
assert.ok(src.includes('the round would publish %s, and origin/main already carries %s'),
  'and the refusal names both versions, so the lane knows what to bump to');
assert.ok(src.includes('one tenth step above %s and land again'), 'the cure is in the sentence');
assert.ok(src.includes("_rule_fixture(root, 'version-ahead.py')"), 'the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os, sys
sys.path.insert(0, 'scripts')
import land
spec = importlib.util.spec_from_file_location('va', os.path.join('tests', 'fixtures', 'version-ahead.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

# two landings claiming the same version: the first merges, the second is refused, the bumped one lands
tip = '196.6.0'
assert m.ahead('196.7.0', tip) is True, 'the first lane is ahead of main and merges'
tip = '196.7.0'   # the first lane merged
assert m.ahead('196.7.0', tip) is False, 'the second lane carries the version main now has, so it must not merge'
assert m.ahead('196.8.0', tip) is True, 'a lane that bumps one tenth step lands'
assert m.ahead('196.6.0', tip) is False, 'a lane behind main is refused too'
assert m.ahead('196.10.0', '196.9.0') is True, 'the comparison is numeric, not lexicographic'
assert m.ahead('', '196.7.0') is True, 'an unreadable tree version does not refuse a landing on its own'
assert m.ahead('196.7.0', '') is True, 'and neither does an unreadable tip'
assert hasattr(land, 'version_ahead_of_tip'), 'land.py asks the question'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a version main already has stops the landing');
