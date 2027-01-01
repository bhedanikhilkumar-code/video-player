// Round 8579 (worker 4, from main). Two rounds in a row were killed at the sandbox wall after the merge, and the part that got cut
// was the proof line at the end - so the lane had to reconstruct the merge by hand from git afterwards. The last thing a killed
// process does is the thing nobody sees, so the proof is printed the moment the merge call returns, before the lock goes back and
// before the watch that waits on the merged head.
//
// This is a source-order check, and it is labelled as one: the ordering of a print inside a live landing cannot be observed without
// merging a real branch, so what is pinned is that the line exists, names the base and the commit and the merge, carries the command
// that proves it, and sits between the merge call and the release.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'land.py'), 'utf8').split('\n');
const lineOf = (needle, from = 0) => {
  const i = src.findIndex((l, n) => n >= from && l.includes(needle));
  return i < 0 ? -1 : i + 1;
};

const mergeCall = lineOf('merge = merge_once(pr, title)');
// Round 11277 (w4): the line itself moved into merge_line(), so what this guard pins is the ORDER it is printed in, and
// what it says is asserted by driving merge_line() in the round's own guard. The claim here is unchanged: printed after
// the merge returns, before the lock goes back and before the watch.
const proof = lineOf('print(merge_line(');
// Round 11277 (w4): the needle was 'release_lock(tok)', and the call gained arguments (landed=..., lane=...) in a later
// round, so this guard has been reading red on main for a while - the line is there, the search could not see it. The
// needle stops at the call now, and the claim is unchanged: the proof line is printed before the lock goes back.
const release = lineOf('release_lock(tok', mergeCall);
const watch = lineOf("watch_pages(merge['sha'], tok)", mergeCall);

assert.ok(mergeCall > 0, 'the merge call is where it was');
assert.ok(proof > 0, 'the proof line exists');
assert.ok(proof > mergeCall, 'printed after the merge returns: proof line ' + proof + ', merge ' + mergeCall);
assert.ok(release > proof, 'and before the lock goes back, so a kill after it still leaves the proof: proof ' + proof + ', release ' + release);
assert.ok(watch > proof, 'and before the watch, which is the slow part that gets cut: proof ' + proof + ', watch ' + watch);

const text = src.slice(proof - 1, proof + 1).join('\n');
assert.match(text, /merge_line\(args\.base, sha, merge\['sha'\]/, 'it is given the base, the commit and the merge');

console.log('round8579: the proof line is printed the moment the merge returns, before the release and the watch');
