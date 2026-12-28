// Round 13386 (w11): two cut points in the desk itself, both about what a lane can read off the screen when its call dies.
// 1. The tag is the thing that makes a version real, and it was published after the claim release, the ledger audit and the
//    branch delete - so w10's 13376 was cut between the merge and the tag and left a landed merge whose version nobody
//    could release, with no line anywhere saying so.
// 2. A prep that prints "delete -" as a placeholder for "nothing" was parsed as a request to delete a path literally named
//    "-", carried to createCommitOnBranch and refused there with a sentence about the repository.
// Measured on the base (be4a68c7): the tag call sits after report_ledger_gaps and drop_branch, and parse_prep_output turns
// "delete -" into delete=['-']. After: the tag is published right after the proof line, and a dash is refused where the
// plan is read.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');

// 1. The tag is published before the claim release and the ledger audit, and immediately after the merge line.
const atTag = SRC.indexOf("maybe_publish_release(tok, merge['sha']");
const atClaims = SRC.indexOf('release_claims_phased(tok, recorded_numbers');
const atLedger = SRC.indexOf('report_ledger_gaps(root, base=args.base)');
const atMergeLine = SRC.indexOf('print(merge_line(args.base, sha,');
assert.ok(atTag > 0 && atClaims > 0 && atLedger > 0, 'the three post-merge steps are in scripts/land.py');
assert.ok(atTag < atClaims,
  'the tag is published before the claim is released, so a cut between them leaves the version published');
assert.ok(atTag < atLedger,
  'the tag is published before the ledger audit, so a cut in the audit leaves the version published');
assert.ok(atTag - atMergeLine < 2000,
  'the tag is published immediately after the merge line, not at the end of the landing');

// 2. The resume hint is printed where the PR number first exists - before the merge, so a call cut after the merge can be
// finished by reading it off the screen.
const atHint = SRC.indexOf('opened PR #%s - if this call dies');
const atMerge = SRC.indexOf('def merge_once(');
assert.ok(atHint > 0, 'the finish prints the --resume hint with the PR number');
assert.ok(atHint < atMerge, 'the hint is printed when the PR is opened, before the merge');

// 3. A placeholder is not a path: "delete -" is refused where the plan is read, and a bare "delete" is still fine.
function plan(text) {
  const code = 'import sys;sys.path.insert(0,"scripts");import land,json;'
    + 'print(json.dumps(land.parse_prep_output(' + JSON.stringify(text) + ')))';
  return execFileSync('python3', ['-c', code], { cwd: ROOT, encoding: 'utf8' }).trim();
}
let refused = null;
try {
  plan('base ' + 'a'.repeat(40) + '\nfiles index.html\ndelete -\n');
} catch (e) {
  refused = String((e.stderr || '') + (e.stdout || ''));
}
// Round 13456 (w11): this assertion pinned the refusal's exact wording ("placeholder, not a path") and went red when a later
// land.py round made the sentence clearer - "a dash is a placeholder for an empty list, not a path". The rule is that the
// refusal says both things, not that it says them in this order, so the two ideas are asserted separately and the sentence
// can keep improving.
assert.ok(refused && /placeholder/.test(refused) && /not a path/.test(refused),
  'a "delete -" plan is refused with a sentence that says the line is a placeholder, not a path: ' + refused);
assert.ok(/nothing after it/.test(refused), 'and the sentence says what a prep with no deletions prints instead');
const clean = JSON.parse(plan('base ' + 'a'.repeat(40) + '\nfiles index.html\ndelete\n'));
assert.deepEqual(clean.delete, [], 'a bare "delete" still means this round deletes nothing: ' + JSON.stringify(clean.delete));

console.log('round13386: the tag comes before the bookkeeping, the resume hint is printed at the PR, and a placeholder is not a path');
