// GUARD-BUDGET: 60 s
// Round 16220 (w13), from w2's 16180: two merges carried 205.0.0. The version check ran with the lock ours and before the commit; the merge came
// minutes later, after a re-apply, a build and a pull request.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

const at = src.indexOf("return api('PUT', '/repos/%s/pulls/%s/merge' % (REPO, pull['number'])");
assert.ok(at > 0, 'the merge request is where a version stops being a plan and becomes a merge');
const before = src.slice(Math.max(0, at - 900), at);
assert.ok(before.includes('check_version_free(tok, root, args.files, base=args.base)'),
  'the version is asked about again immediately before the merge, not only before the commit');
assert.ok(src.includes('def version_is_checked_at_the_merge():'), 'and the rule that decides it is a committed fixture');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'version-at-the-merge.py')"), 'which the guard can drive');
console.log('ok - a version is checked at the merge');
