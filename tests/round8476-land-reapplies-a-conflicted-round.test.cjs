// GUARD-BUDGET: 45 s - measured 25.32, 25.26 and 25.87 s alone on a quiet box at f44aad7d and the tip after it on
// 2026-12-23, green, against the 30 s it declared. It drives a real landing through a conflicted re-apply, so the room above the measurement is for the
// loaded run a landing's sample gives it.
// Round 8476 (worker 4), tooling: land.py re-applies a conflicted round once instead of retrying the same merge.
//
// Two lanes lost a night's rounds to a merge that answered 405 after a clean gate and a clean test, and the script
// answered by retrying the identical merge four times with a three second pause. Every landing rewrites index.html and
// renames app-1, so any merge that lands while a lane is preparing touches the same two files and the conflict is
// certain, not unlucky. This checks the decision the script now makes, and that the blind loop is gone.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const call = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import sys, json; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }));

// The contract a --prep command prints, and the difference between a line that is absent and a line that is empty.
const plan = call('land.parse_prep_output("base ' + 'a'.repeat(40) + '\\nfiles index.html app-1.x.js\\ndelete app-1.y.js\\npatch m.py\\n")');
assert.equal(plan.base, 'a'.repeat(40), 'the base line is read: ' + JSON.stringify(plan));
assert.deepEqual(plan.files, ['index.html', 'app-1.x.js'], 'the files line is read: ' + JSON.stringify(plan));
assert.deepEqual(plan.delete, ['app-1.y.js'], 'the delete line is read: ' + JSON.stringify(plan));
assert.deepEqual(plan.patch, ['m.py'], 'the patch line is read: ' + JSON.stringify(plan));
const empty = call('land.parse_prep_output("base ' + 'b'.repeat(40) + '\\nfiles a.js\\ndelete\\n")');
assert.deepEqual(empty.delete, [], 'a "delete" line with nothing after it means this round deletes nothing');
assert.equal(empty.patch, null, 'a missing patch line is None, not an empty list');

// The decision. A conflicted pull request is re-applied when a --prep command can do it, and stops with that sentence
// when none was given; an uncomputed state is asked about again rather than read as a conflict.
assert.equal(call('land.merge_conflict_retry({"mergeable": False, "mergeable_state": "dirty"}, True)[0]'), 'retry');
assert.equal(call('land.merge_conflict_retry({"mergeable": False, "mergeable_state": "dirty"}, False)[0]'), 'stop');
assert.equal(call('land.merge_conflict_retry({"mergeable": None, "mergeable_state": "unknown"}, True)[0]'), 'ask_again');
assert.equal(call('land.merge_conflict_retry({"mergeable": True, "mergeable_state": "blocked"}, True)[0]'), 'stop');
const why = call('land.merge_conflict_retry({"mergeable": False, "mergeable_state": "dirty"}, False)[1]');
assert.match(why, /no --prep command was given/, 'the stop sentence says what was missing: ' + why);

// And the blind retry that this replaces is gone: four attempts at the same merge is the shape that cost the lanes.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(!/for attempt in range\(4\)/.test(source), 'the four-attempt retry of the same merge is gone');
assert.match(source, /--prep/, 'and the re-apply hook is there in its place');
console.log('round8476: the conflict decision, the prep contract and the removed blind retry all check out');
// A renamed bundle is declared WHOLEFILE_n "<path> <base> absent" and _declared_hashes reads those too, so the
// deleted-bundle warning asked the wrong question at first and fired on the correct form as well. Only BASEFILE
// declarations count.
const os = require('node:os');
const tmpModule = path.join(os.tmpdir(), 'round8476-module.py');
fs.writeFileSync(tmpModule, [
  'BASEFILE_0 = "index.html ' + 'a'.repeat(64) + '"',
  'WHOLEFILE_1 = "app-1.dead.js ' + 'b'.repeat(64) + ' absent"',
  'BASEFILE_2 = "docs/lane-notes/w3.md ' + 'c'.repeat(64) + '"',
].join('\n') + '\n');
const basefiles = call('land._basefile_paths(["' + tmpModule + '"])');
assert.deepEqual(basefiles.sort(), ['docs/lane-notes/w3.md', 'index.html'],
  'only BASEFILE declarations count as base hashes: ' + JSON.stringify(basefiles));
console.log('round8476: a WHOLEFILE declaration is not read as a BASEFILE one');
// 'unstable' is a wait, not a conflict: a Cloudflare Pages preview starts on every push, so a lane that merges within
// a minute of pushing is refused once. The wait names the check that held it up, because "waiting on Cloudflare Pages"
// is a sentence a lane can act on and "unstable" is not.
assert.equal(call('land.merge_conflict_retry({"mergeable": True, "mergeable_state": "unstable"}, True)[0]'), 'wait');
assert.equal(call('land.merge_conflict_retry({"mergeable": True, "mergeable_state": "unstable"}, False)[0]'), 'wait');
assert.equal(call('land.holding_check([{"name": "Cloudflare Pages", "status": "in_progress"}])'), 'Cloudflare Pages');
assert.equal(call('land.holding_check([{"name": "CodeRabbit", "status": "completed"}, {"name": "Pages", "status": "queued"}])'), 'Pages');
assert.equal(call('land.holding_check([{"name": "CodeRabbit", "status": "completed"}])'), null);
console.log('round8476: unstable waits for the named check instead of re-applying');
// A wait that merged must not fall into the re-apply block: the first version of it did, and crashed on a landing with
// no --prep command by running the prep with None. The re-apply is guarded on the conflict verdict alone.
// Round 8505: 8496 and 8503 restructured this block - it is a bounded two-attempt loop now, and the prep inside it runs
// with the lock released - so the shape assertion has to follow the block rather than a line inside it. What it still
// guarantees is the thing it was written for: the re-apply runs on a conflict verdict and nowhere else.
assert.match(source, /if verdict == 'retry':[\s\S]{0,900}?for attempt in \(1, 2\):[\s\S]{0,400}?main_now = api/,
  'the re-apply block runs only on a conflict verdict');
console.log('round8476: a successful wait does not fall into the re-apply');
// A docs-only landing installs no devDependencies, and the gate's static checks need acorn; resolving the module
// directory only when playwright was about to run made a note fail where a bundle passed.
assert.ok(source.indexOf("acorn = module_dir('acorn')") > 0, 'acorn is resolved by name');
assert.ok(source.indexOf("acorn = module_dir('acorn')") < source.indexOf('if with_load or args.test:'),
  'and before the branch that only runs for a page load or a test');
console.log('round8476: acorn is resolved for a docs landing too');
// An attachment arrives with a hash suffix, and a lane that commits it under that name leaves a file no follow-up
// test will find. land.py warns and names the canonical filename; it does not rename behind the lane's back.
//
// Round 11276 (w4): this used to drive land.py against the clone the guard happened to be sitting in, and land.py
// refuses a base that is behind origin/main - so on any commit that was not the tip the call aborted before the
// warning was printed and this guard read red for a tree where the tool was fine. w6 reproduced exactly that at
// b32d4d2f, and the guard passed at the tip with a byte-identical land.py. The tool is driven in a throwaway
// repository with its own origin/main now, so the guard asks about the tool and not about which commit the clone is on.
const suffixed = 'tests/round9999-probe.browser-abcdef12.cjs';
const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'round8476-'));
let warned = '';
try {
  const git = (args) => execFileSync('git', args, { cwd: tmpRepo, encoding: 'utf8' }).trim();
  git(['init', '-q']);
  git(['config', 'user.email', 'round@example.test']);
  git(['config', 'user.name', 'round']);
  fs.mkdirSync(path.join(tmpRepo, 'scripts'));
  fs.mkdirSync(path.join(tmpRepo, 'tests'));
  fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(tmpRepo, 'scripts', 'land.py'));
  fs.writeFileSync(path.join(tmpRepo, 'README.md'), 'probe\n');
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  const base = git(['rev-parse', 'HEAD']);
  git(['update-ref', 'refs/remotes/origin/main', base]);
  // Round 12802 (w16): land.py refuses a title and a message that do not open with a round number now, so a fixture whose
  // title is the word "probe" is turned away before the suffix check this guard exists for. The fixture names a number
  // that is not a round of its own; the suffix warning is still the thing asserted.
  for (const [name, text] of [['m', 'Round 9999 (w4): a probe round'], ['t', 'Round 9999 (w4): a probe round'], ['b', 'Round 9999 (w4): a probe round']]) {
    fs.writeFileSync(path.join(tmpRepo, name + '.txt'), text + '\n');
  }
  fs.writeFileSync(path.join(tmpRepo, suffixed), '// probe\n');
  try {
    warned = execFileSync('python3', ['scripts/land.py', '--check-only', '--branch', 'probe', '--base', base,
      '--message-file', path.join(tmpRepo, 'm.txt'), '--title-file', path.join(tmpRepo, 't.txt'),
      '--body-file', path.join(tmpRepo, 'b.txt'), '--files', suffixed, '--repo-dir', tmpRepo, '--no-prep'],
      { cwd: tmpRepo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    warned = String(e.stdout || '') + String(e.stderr || '');
  }
} finally {
  fs.rmSync(tmpRepo, { recursive: true, force: true });
}
assert.match(warned, /carries an attachment hash suffix/, 'the suffixed path is named: ' + warned.slice(0, 300));
assert.match(warned, /round9999-probe\.browser\.cjs/, 'and the canonical name is given: ' + warned.slice(0, 300));
console.log('round8476: an attachment hash suffix is named with the name to use instead');
// The wait is its own short call now: a landing that hits a running check names the PR and the resume command instead of
// holding the caller open for a gate, a test, a commit and up to a minute of polling - which is what died at the wall.
let noArgs = '';
try {
  execFileSync('python3', ['scripts/land.py', '--branch', 'probe'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  noArgs = String(e.stdout || '') + String(e.stderr || '');
}
// Round 13075 (queue lane): land.py's refusal was rewritten by round 12830 - it now says "--base is required.",
// names --branch and --from-gate, and explains what --round does exempt. The property this asserts is that a fresh
// landing without a base is refused and the refusal names the missing flag; pinning the rest of the sentence made the
// guard read red on a tool that was right. It matches the refusal, not the prose.
assert.match(noArgs, /--base is required/,
  'a fresh landing still needs its base: ' + noArgs.slice(-300));
assert.match(noArgs, /--from-gate/, 'and the refusal names where a landing does get its base from: ' + noArgs.slice(-300));
assert.match(source, /def resume\(pr_number\)/, 'the resume path exists');
assert.ok(source.indexOf('--resume %s') > 0, 'and the landing prints the command to finish a waiting merge');

// A bundle relinked under a landing shows up as a dirty pull request; the sentence names what moved.
assert.match(call('land.stale_bundle(["app-1.aaaa111111.js", "index.html"], "app-1.bbbb222222.js")'),
  /relinked app-1 from app-1\.aaaa111111\.js to app-1\.bbbb222222\.js/, 'the moved bundle is named');
assert.equal(call('land.stale_bundle(["app-1.aaaa111111.js"], "app-1.aaaa111111.js")'), '',
  'and nothing is said when the bundle did not move');
console.log('round8476: the wait is a separate call and a moved bundle is named');
// The first --resume waited on every 405 and called it "the check is still running", so a pull request that went dirty
// under it got a minute of waiting and a sentence that was not true. The three states have three answers.
assert.equal(call('land.resume_plan({"mergeable": False, "mergeable_state": "dirty"}, [])[0]'), 'reapply');
assert.equal(call('land.resume_plan({"mergeable": None, "mergeable_state": "unknown"}, [])[0]'), 'ask_again');
assert.equal(call('land.resume_plan({"mergeable": True, "mergeable_state": "unstable"}, [{"name": "Cloudflare Pages", "status": "in_progress"}])[0]'), 'wait');
assert.equal(call('land.resume_plan({"mergeable": True, "mergeable_state": "clean"}, [])[0]'), 'merge');
console.log('round8476: resume tells a conflict, an uncomputed state and a running check apart');







