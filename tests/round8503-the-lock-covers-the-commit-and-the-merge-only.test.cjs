// Round 8503 (worker 4), tooling: the landing lock covers the commit and the merge, and nothing that waits.
//
// A measured landing held the lock seven seconds; the 254 s other lanes reported was the re-apply loop running a prep
// inside it and the Pages poll sitting there too. Neither needs what the lock protects. So: the prep runs with the lock
// released and the lock is taken again for the commit and the merge; the merge releases it before anything waits on the
// merged head; and because the prep now runs outside the lock, the round's own test is re-run on the re-applied tree
// before the commit - so a commit land.py merges has had its test run on the tree it is committing.
//
// The wiring checks below are shape assertions on the source, which is the weakest kind and is said so: producing a real
// conflict and a real Pages wait on demand is not something a test can do here.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

// The Pages verdict, by the API's own fields.
assert.deepEqual(py('land.pages_verdict([{"name":"Cloudflare Pages","status":"in_progress","conclusion":None}])'),
  [false, [], ['in_progress']], 'a running check is not settled');
assert.deepEqual(py('land.pages_verdict([{"name":"Cloudflare Pages","status":"completed","conclusion":"success"}])'),
  [true, [], ['success']], 'a green check is settled and not red');
assert.deepEqual(py('land.pages_verdict([{"name":"Cloudflare Pages","status":"completed","conclusion":"failure"}])'),
  [true, ['failure'], ['failure']], 'a failed check is settled and red');
assert.deepEqual(py('land.pages_verdict([{"name":"CodeRabbit","status":"completed","conclusion":"success"}])'),
  [false, [], []], 'another lane\'s check is not the Pages check');

const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

// The prep runs with the lock released, and the lock is taken again before the commit. Absolute offsets, because a
// slice of this file is not a small thing and an early match inside it proves nothing.
//
// Round 8546: this is checked at every prep site, and the sites are found as CALLS. Round 8543 added a second prep - the one
// that runs before the first attempt - and the old check broke on it in a way that had nothing to do with the lock: it
// searched for the first prep, then searched backwards for the nearest `release_lock(tok)`, and the nearest match was the
// function's own `def release_lock(tok):` forty-five thousand characters earlier. A guard that reads a definition as a call
// is measuring the wrong thing, so the matchers are anchored to indented call lines now, and each prep site has to show the
// lock was released before it and not taken again in between.
const callSites = (text, re) => [...text.matchAll(re)].map((m) => m.index);
// Round 11148: this pinned the call's whole argument list, so it went red the moment a later round added landed= and
// lane= to release_lock - and with no release sites found, every prep then read as "runs while the lock is held".
// The claim is that the release happens at an indented call, not what the call carries; the def is excluded by the
// leading whitespace and by matching the callee.
const RELEASE_CALL = /^\s+release_lock\(tok[,)]/gm;
// Round 13116 (w4): this pinned the call's whole argument list - `acquire_lock(tok, args.branch)` - and the landing now
// passes root= and units= to it, so the matcher found no call at all and the order check below read -Infinity. This is the
// THIRD time this guard has been re-pointed (8546 fixed a definition read as a call, 11148 a release that grew arguments),
// and it is the same mistake each time: keyed to the shape of a call rather than to the property. The property is an ORDER
// - the round's test runs on the re-applied tree before the lock is taken for the commit - and the weakest honest way to
// read it from source is the callee plus its first argument, never the whole list. What would replace it: a landing that
// reports its phases (land.py already prints 'land: phase <name> at <t>s'), so the guard could read the ORDER out of the
// stream instead of out of the text.
const ACQUIRE_CALL = /^\s+acquire_lock\(tok, args\.branch\b/gm;
const PREP_CALL = /subprocess\.run\(\['sh', '-c', args\.prep\]/g;

// The check, as a function, so it can be shown to refuse as well as accept: a prep that runs while the lock is held is the
// thing this guard exists to catch, and the synthetic case below is that exact shape.
function prepProblems(text) {
  const problems = [];
  const releases = callSites(text, RELEASE_CALL);
  const acquires = callSites(text, ACQUIRE_CALL);
  const preps = callSites(text, PREP_CALL);
  const before = (sites, at) => Math.max(-1, ...sites.filter((i) => i < at));
  preps.forEach((prepAt) => {
    const releasedBefore = before(releases, prepAt);
    const takenBefore = before(acquires, prepAt);
    // Round 11148: one prep site is inside the lock BY DESIGN - the re-apply after a conflict, which rebuilds onto the
    // base the lock holds. Its rule is not "runs unlocked" but "the re-applied tree is gated again before the
    // commit", so that is what is checked for it, and the unlocked rule stays for every other prep.
    const regated = /'the re-applied tree'|'the re-prepped tree'/.test(text.slice(prepAt, prepAt + 4000));
    if (takenBefore !== -1 && releasedBefore < takenBefore && regated) {
      return;
    }
    if (takenBefore !== -1 && releasedBefore < takenBefore) {
      problems.push('the prep at ' + prepAt + ' runs while the lock is held');
    } else if (takenBefore !== -1 && prepAt - releasedBefore >= 3000) {
      problems.push('the prep at ' + prepAt + ' is far from the release that should precede it');
    }
  });
  return problems;
}

assert.deepEqual(prepProblems(source), [], 'every prep in the landing runs with the lock released');
const heldShape = prepProblems([
  '        acquire_lock(tok, args.branch)',
  "        subprocess.run(['sh', '-c', args.prep], cwd=root)",
].join('\n'));
assert.equal(heldShape.length, 1, 'it refuses a prep inside the lock, which is the shape it exists to catch');
assert.match(heldShape[0], /runs while the lock is held/, 'and says which one: ' + heldShape[0]);
assert.deepEqual(prepProblems([
  '        acquire_lock(tok, args.branch)',
  '        release_lock(tok)',
  "        subprocess.run(['sh', '-c', args.prep], cwd=root)",
].join('\n')), [], 'while the released-before shape is accepted');

const acquireCalls = callSites(source, ACQUIRE_CALL);
const prepSites = callSites(source, PREP_CALL);
const rerunAt = source.indexOf('re-running %d test file(s)');
assert.ok(rerunAt > prepSites[0], 'the round test runs after a prep');
assert.ok(rerunAt > 0, 'the re-applied tree is tested in the source at all - the marker this order check reads: ' + rerunAt);
assert.ok(Math.max(-1, ...acquireCalls.filter((i) => i > rerunAt)) > rerunAt,
  'and the lock is taken again only after the test has run on the re-applied tree');
// Round 11148: this pinned the sentence "failed on the re-applied tree", which a later round reworded to "fails". The
// claim is that a failing test on the re-applied tree STOPS the landing, so the call that stops it is matched now.
assert.match(source, /stop\(5, test_failed_sentence\([^)]*where='on the re-applied tree'/,
  'and a failure there stops the landing before the lock is taken');

// A successful merge gives the lock back before anything watches the merged head.
const mergeAt = source.indexOf('merge = merge_once(pr, title)');
const watchAt = source.indexOf('watch_pages(merge', mergeAt);
// Round 11148: this matched the literal release_lock(tok), and a later round added landed= and lane= to that call, so the
// literal stopped existing and the check read -1. The contract here is an ORDER: a release call between the merge and the
// watch. Matching the callee rather than its argument list is what keeps that order checkable when the release grows
// arguments, which is the thing it legitimately did.
// Round 13116 (w4): and this matched one spelling of the release. The landing now releases through release_lock_phased on
// the merge path (12456 moved the release ahead of the claim clearing and the audit), so the literal found only the older
// plain call and the order read backwards. Both spellings are the release: the callee family is matched, not one name.
const releaseBeforeWatch = Math.max(-1, ...callSites(source, /^\s+release_lock(?:_phased)?\(tok\b/gm).filter((i) => i < watchAt));
assert.ok(watchAt > mergeAt && releaseBeforeWatch > mergeAt,
  'the merge releases the lock before the watch');
assert.match(source, /git revert -m 1/, 'and a red Pages tells the merging lane to revert its own merge');
console.log('round8503: the lock covers the commit and the merge, and the re-applied tree is tested before it is committed');
