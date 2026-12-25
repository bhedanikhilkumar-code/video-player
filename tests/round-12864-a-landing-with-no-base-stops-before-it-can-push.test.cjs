// Round 12864 (w16): an incomplete landing stops at argument parsing, before it can fetch, prep or commit anything.
//
// Tonight's census found four guards - 8547, 8550, 8553, 8556 - that spawn ['scripts/land.py', '--branch', 'x'] against
// this repository and assert the "--base is required" refusal. They were the reason the census first read as eighteen
// guards one missing argument away from a push, and the honest version is narrower and more uncomfortable: they are safe
// because an argument they never pass has no default.
//
// That is a safety property that holds only because something else has not changed. The day someone gives --base a
// default of origin/main - a reasonable-looking convenience, and one that would make a lane's life easier - those four
// guards keep passing, because they assert a refusal that no longer happens only when it happens... and they would go red.
// The point of this guard is that the failure is loud at the moment the default is added, rather than at the moment a
// probe reaches a push.
//
// So it asserts the property directly, on the entry itself: an incomplete call exits 2, says --base is required, says
// nothing was committed, makes no API call at all, does not run the --prep it was handed, and leaves both the fixture and
// this repository exactly as they were.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const { fixtureRepo, ROOT } = require('./fixture-repo.cjs');

const fx = fixtureRepo();
const rootBranchesBefore = fx.rootBranches();
const fixtureHeadBefore = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: fx.dir, encoding: 'utf8' }).trim();

const msg = path.join(fx.work, 'm.txt');
fs.writeFileSync(msg, 'Round 9999 (w4): a probe with no base\n');

// 1. the four guards' call, verbatim: no --base, nothing else
const bare = fx.run(['--branch', 'x']);
assert.equal(bare.status, 2, 'a landing with no --base exits 2: ' + bare.stdout + bare.stderr);
assert.match(String(bare.stdout) + String(bare.stderr), /--base is required/,
  'and says which argument is missing: ' + bare.stdout + bare.stderr);
// the refusal does not carry a "nothing was committed" line, and it does not need to: the assertions below prove
// nothing ran. Asserting the sentence anyway would pin prose that is not the property.

// 2. a call that carries everything but the base is refused by the same check, so the refusal is not one of several
const nearly = fx.run(['--branch', 'x', '--files', 'index.html', '--message-file', msg]);
assert.equal(nearly.status, 2, 'a call with files and a message but no --base still exits 2: ' + nearly.stdout + nearly.stderr);
assert.match(String(nearly.stdout) + String(nearly.stderr), /--base is required/, 'and names --base, not something else');

// 3. and the --prep it was handed did not run: the refusal is at argument parsing, not after the work
const touched = path.join(fx.work, 'prep-ran.txt');
const withPrep = fx.run(['--branch', 'x', '--prep', 'touch ' + touched]);
assert.equal(withPrep.status, 2, 'a call with a prep and no --base exits 2: ' + withPrep.stdout + withPrep.stderr);
assert.equal(fs.existsSync(touched), false, 'the prep did not run before the argument check - if it had, the check is in the wrong place');

// 4. nothing was fetched, nothing was committed, and neither tree moved
assert.deepStrictEqual(fx.calls(), [], 'no API call at all: an incomplete landing must not read or write the repository');
assert.strictEqual(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: fx.dir, encoding: 'utf8' }).trim(), fixtureHeadBefore,
  'the fixture did not move');
assert.strictEqual(execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: fx.dir, encoding: 'utf8' }).trim(), 'main',
  'and it is still on main, with no probe branch created');
assert.strictEqual(fx.rootBranches(), rootBranchesBefore, 'and this repository is untouched');
fx.cleanup();

console.log('round 12864: an incomplete landing stops at argument parsing - exit 2, --base is required, nothing committed, '
  + 'no API call, no prep run, and neither tree moved');
