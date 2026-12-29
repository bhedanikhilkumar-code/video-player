#!/usr/bin/env node
// Round 8534 (worker 4, from main). The repo grew by 200 branches in twenty minutes while fifteen lanes were deleting
// theirs by hand: a branch per round is litter generated faster than it can be swept. The landing now clears its own,
// but only once the merge is proved on main - a branch whose merge was refused belongs to whoever retries the round,
// which is how a lane found a round 9890 copy that had landed as 9891.
//
// Shape assertions, and I am saying so: the delete itself needs a live merged pull request, which a guard cannot arrange.
// What is checked is the path it builds, that it goes through the API rather than a push (lane clones carry no credentials
// on their remote, so `git push origin --delete` cannot authenticate), that a failure prints rather than being swallowed,
// and that both landing paths call it after the merge proof.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

assert.equal(py('land.branch_ref_path("w4-8534-x")'), '/repos/bhedanikhilkumar-code/video-player/git/refs/heads/w4-8534-x',
  'the delete path names the head ref of the branch');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const drop = src.slice(src.indexOf('def drop_branch('), src.indexOf('def main():'));
assert.match(drop, /api\('DELETE', branch_ref_path\(branch\)/, 'the delete goes through the API');
assert.ok(!/subprocess[^\n]*push[^\n]*--delete/.test(src), 'and nothing in the landing shells out to a push that cannot authenticate');
assert.match(drop, /was NOT deleted \(http %s\)/, 'a failed delete is printed, not swallowed');
assert.match(drop, /update-ref', '-d', 'refs\/remotes\/origin/, 'and the local remote-tracking ref is pruned');
// The confirmation is the only evidence: a delete call that returned is not a ref that is gone.
assert.match(drop, /api\('GET', branch_ref_path\(branch\)/, 'the ref is read back after the delete');
assert.match(drop, /is STILL THERE after the delete call returned/, 'and a ref that survived is reported, not assumed gone');

const landedSites = src.split('drop_branch(').length - 1;
assert.ok(landedSites >= 3, 'the helper and both call sites exist: ' + landedSites);
for (const proof of ["print('  proof: on GitHub, and a parent of the merge", "print('  PR #%s %s'"]) {
  const at = src.indexOf(proof);
  assert.ok(at > 0, 'the proof line is there: ' + proof);
  // Round 12802 (w16): the delete follows the proof, and the room between them is 486 characters now - the window was 400
  // and read red without the order having changed at all. The window is a proxy for "after", so it is widened to what the
  // code actually takes rather than the order being asserted some other way.
  const after = src.slice(at, at + 800);
  assert.match(after, /drop_branch\(tok,/, 'and drop_branch follows it: ' + proof);
}

console.log('round8534: the landing deletes its own branch, after the merge is proved, through the API');
