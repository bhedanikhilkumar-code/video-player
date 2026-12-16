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
const prepAt = source.indexOf("subprocess.run(['sh', '-c', args.prep]");
const releasedBeforePrep = source.lastIndexOf('release_lock(tok)', prepAt);
assert.ok(prepAt > 0 && releasedBeforePrep > 0, 'the prep runs after a release_lock call');
assert.ok(prepAt - releasedBeforePrep < 3000, 'and that release is the one immediately before it, not an earlier landing');
const rerunAt = source.indexOf('re-running %d test file(s)');
const lockAfterRerun = source.indexOf('acquire_lock(tok, args.branch)', rerunAt);
assert.ok(rerunAt > prepAt, 'the round test runs after the prep');
assert.ok(lockAfterRerun > rerunAt, 'and the lock is taken again only after the test has run on the re-applied tree');
assert.match(source, /failed on the re-applied tree/, 'and a failure there stops the landing before the lock is taken');

// A successful merge gives the lock back before anything watches the merged head.
const mergeAt = source.indexOf('merge = merge_once(pr, title)');
const watchAt = source.indexOf('watch_pages(merge', mergeAt);
assert.ok(watchAt > mergeAt && source.lastIndexOf('release_lock(tok)', watchAt) > mergeAt,
  'the merge releases the lock before the watch');
assert.match(source, /git revert -m 1/, 'and a red Pages tells the merging lane to revert its own merge');
console.log('round8503: the lock covers the commit and the merge, and the re-applied tree is tested before it is committed');
