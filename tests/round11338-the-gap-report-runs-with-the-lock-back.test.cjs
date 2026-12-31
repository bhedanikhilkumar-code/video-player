// Round 11338 (worker 4), from main and w12: report_ledger_gaps reads the merged tip with `git fetch`, and its call site sat
// between the merge and the lock release - so the fetch ran while the lock was held. A fetch moves the local origin/main past
// the tree the lock holds, and an in-lock gate then reads this lane's tree as removing another lane's commits. The position is
// the contract here, so the first assertion reads it out of the source: the report comes after the release, never before.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8').split('\n');
// Round NUMBER (w16): the call site now reads `missing_rows = report_ledger_gaps(root, base=args.base)`, so a line
// that trims to exactly the old text no longer exists and the guard could not find the call at all. It matches the
// call by shape now - the assignment or the bare call - and the order it asserts is unchanged: the report runs
// after the lock is back, never while it is held.
const callAt = src.findIndex((l) => /(^|= )report_ledger_gaps\(/.test(l.trim()));
// Round 12933 (w4): the release now prints a phase before it runs, so it is release_lock_phased. This guard's subject was
// never the function's name - it is where the release sits relative to the work - so the anchor accepts either name and
// every assertion below is unchanged.
const releaseAt = src.findIndex((l) => /^release_lock(?:_phased)?\(tok, landed=/.test(l.trim()));
assert.ok(callAt > 0, 'the gap report is called at all');
assert.ok(releaseAt > 0, 'the lock is released on the merged path');
assert.ok(callAt > releaseAt, 'the gap report runs after the lock is back, never while it is held (call ' + callAt + ', release ' + releaseAt + ')');

const file = path.join(os.tmpdir(), 'gapreport-' + process.pid + '.py');
fs.writeFileSync(file, `
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m.report_ledger_gaps('.')
`);
const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
assert.match(out, /ledger: (every round that landed|not checked|\d+ round\(s\) landed)/, 'the report says what it found: ' + out.trim().slice(0, 200));
console.log('PASS the gap report runs with the lock back and still reads the merged tip: ' + out.trim().split('\n').pop().slice(0, 120));
