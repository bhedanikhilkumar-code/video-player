// Round 11797 (worker 4), from main: scripts/bundles.manifest records the bytes the tree shipped, and it is only honest if it is
// committed with the bundle it describes. A relink rewrites it, so a bundle round that does not name it commits a tree whose
// manifest still names the previous bundle - and the next lane's gate fails on a mismatch that is not theirs. scripts/land.py now
// refuses that before anything is committed.
//
// The first half drives the real entry: land.py's own --check-only, which runs the preflight a landing runs, so the wiring is
// proven rather than assumed. That is a preflight against the live repository, so it needs the same API token a landing needs;
// without it the guard fails loudly instead of passing quietly. The second half drives the check itself against a small
// repository built here: clean passes, modified and undeclared refuses with the remedy, modified and declared passes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const check = path.join(root, 'scripts', 'check-manifest-declared.py');
const land = path.join(root, 'scripts', 'land.py');
const manifest = path.join(root, 'scripts', 'bundles.manifest');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'manifest-declared-'));

// ---- the real entry: a landing refuses a tree whose manifest it is not committing
const before = fs.readFileSync(manifest);
const title = path.join(scratch, 'title.txt');
const body = path.join(scratch, 'body.txt');
const message = path.join(scratch, 'message.txt');
// Round NUMBER (w16): land.py now refuses a title whose first line names no round number - a landing that names none
// would arrive with no claim check, no ledger row and nothing for the post-merge audit to find. The probe is not a
// landing, so it names a number that is not a round of its own: a placeholder is now a refusal in itself, and the
// refusal this guard exists for is the manifest one.
// Round 13405 (w17), from main: this probe named round 99999, and a row for 99999 sat on the ledger for it - a fixture
// number in the record, so the desk had to be taught to disbelieve it. The number only has to parse as a round number for
// the title check, and this probe never lands: it is a fixture number now, six digits, and it belongs to no ledger row.
fs.writeFileSync(title, 'Round 990001 (w4): a landing refuses a manifest it does not commit\n');
fs.writeFileSync(body, 'A probe round, never landed.\n');
fs.writeFileSync(message, 'Round 990001 (w4): a landing refuses a manifest it does not commit\n\nA probe round, never landed.\n');
// Round 12750 (w16): the base this probe declares has to be the tip land.py itself compares against, and the tree it
// runs on has to be at that tip - the entry refuses a tree that is behind its own base before it ever looks at the
// manifest, so on a lagging tree this probe measured the wrong refusal every time main moved. It reads origin/main
// after a fetch and skips, saying why, when the tree it stands in is behind it: a guard does not move a lane's tree.
execFileSync('git', ['fetch', '-q', 'origin', 'main'], { cwd: root, encoding: 'utf8' });
const base = execFileSync('git', ['rev-parse', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim();
const here = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
if (here !== base) {
  console.log('SKIP this tree is at ' + here.slice(0, 8) + ' and origin/main is at ' + base.slice(0, 8) +
    ' - the probe needs the tree at the tip it declares');
  process.exit(0);
}
try {
  fs.appendFileSync(manifest, 'app-9.deadbeef00.js deadbeef00\n');
  const r = spawnSync('python3', [land, '--branch', 'w4/probe-manifest-refusal', '--lane', 'w4', '--base', base,
    '--files', 'rounds/NUMBERS.md', '--message-file', message, '--title-file', title, '--body-file', body,
    '--no-prep', '--no-guards', '--no-watch', '--check-only'],
  // VP_LAND_REEXEC: land.py re-execs into origin/main's copy when that one differs, and this guard is about the copy in this
  // tree - the one the round is committing. Without this the guard would drive main's land.py and prove nothing about the change.
  { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_CALL_BUDGET: '60', VP_LAND_REEXEC: '1' }) });
  const out = (r.stdout || '') + (r.stderr || '');
  assert.match(out, /does not match .* and this round does not commit it/,
    'land.py refuses a tree whose manifest it is not committing: ' + out.trim().split('\n').slice(-3).join(' | '));
} finally {
  fs.writeFileSync(manifest, before);
}
assert.ok(fs.readFileSync(manifest).equals(before), 'and the guard puts the manifest back exactly as it found it');

// ---- the check itself, against a repository built here
assert.ok(fs.existsSync(check), 'the check script is in the tree');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'manifest-fixture-'));
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
fs.writeFileSync(path.join(dir, 'scripts', 'bundles.manifest'), 'app-1.0123456789.js 0123456789\n');
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
git('init', '-q');
git('config', 'user.email', 'test@example.invalid');
git('config', 'user.name', 'manifest test');
git('add', '-A');
git('commit', '-q', '-m', 'base');
const runCheck = (...files) => {
  const r = spawnSync('python3', [check, '--base', 'HEAD', '--files', ...files], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
};
assert.equal(runCheck().code, 0, 'a tree whose manifest matches its base passes');
fs.appendFileSync(path.join(dir, 'scripts', 'bundles.manifest'), 'app-2.abcdef0123.js abcdef0123\n');
const dirty = runCheck();
assert.equal(dirty.code, 1, 'a manifest that moved and is not committed refuses: ' + dirty.out);
assert.match(dirty.out, /bundles\.manifest/, 'and names the file: ' + dirty.out);
assert.match(dirty.out, /--files/, 'and says to name it in the round: ' + dirty.out);
assert.match(dirty.out, /vp-relink\.cjs/, 'and says what writes it: ' + dirty.out);
assert.equal(runCheck('scripts/bundles.manifest').code, 0, 'the same tree passes once the round commits the manifest');

console.log('PASS a landing refuses a manifest it does not commit, and leaves the repository as it found it');
