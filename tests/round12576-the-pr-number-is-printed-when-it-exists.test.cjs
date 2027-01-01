// Round 12576 (worker 4), from main and w2's killed call: the resume line was printed with the merge report, so a call cut at the
// wall after the merge left a lane with a merged round, a branch to delete and no PR number to resume with.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const created = src.indexOf("pull = api('POST', '/repos/%s/pulls'");
assert.ok(created > 0, 'the PR creation is in the file');
const printAt = src.indexOf('opened PR #', created);
assert.ok(printAt > created, 'the PR number is printed right after the PR is created');
// Round 16917 (w4): the merge is asked through whichever function carries it - merge_once directly, or the ledger-refresh
// wrapper around it - so the step is found by the call shape rather than by one function's name. The property is the same: the
// number is printed before the merge is asked.
const asked = /merge = (?:merge_once|merge_with_ledger_refresh)\(/.exec(src.slice(created));
const mergeAt = asked ? created + asked.index : -1;
assert.ok(mergeAt > printAt, 'and before the merge is asked for: print at ' + printAt + ', merge at ' + mergeAt);
console.log('PASS the PR number is printed when the PR exists, before the merge');
