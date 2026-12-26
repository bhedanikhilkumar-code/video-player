// Round 12712 (w4): --number's stdout is the number and nothing else, and the commentary goes to stderr.
//
// Three lanes lost a number to this output in one night. The sentence is the number plus the commentary around it - a notice
// that the local copy is behind origin/main, the numbers that were skipped and why - and printed as one block the number is
// not the first line. w9 took the first line at 06:47, got a diagnostic, exited without a number, and its claim had already
// been made: the number was orphaned until it broke the claim by hand.
//
// This drives the real command with the API stub, stages a claim so the run has something to skip, and asserts the shape of
// each stream rather than any particular sentence.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'number-out-'));
const log = path.join(tmp, 'calls.json');

// the highest round the ledger records, so the claim staged below is one the allocator will actually consider
const ledger = execFileSync('git', ['show', 'origin/main:rounds/NUMBERS.md'], { cwd: ROOT, encoding: 'utf8' });
const numbers = (ledger.match(/^\| (\d+) \|/gm) || []).map((l) => Number(l.split('|')[1].trim()));
const top = Math.max(...numbers.filter((n) => n < 100000));
const staged = {};
staged[String(top + 1)] = 'number ' + (top + 1) + ' claimed 2026-12-19T00:00:00Z by w13 - another lane holds it [id x]';

const run = spawnSync('python3', [LAND, '--number', '--lane', 'w4', '--why', 'the shape of this output'], {
  cwd: ROOT, encoding: 'utf8', timeout: 100000,
  env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_LAND_REEXEC: '1', VP_LAND_API_STUB: STUB,
    VP_LAND_API_STUB_LOG: log, VP_LAND_API_STUB_MAIN: 'a'.repeat(40),
    VP_LAND_API_STUB_CLAIMS: JSON.stringify(staged) },
});
const out = String(run.stdout || '');
const err = String(run.stderr || '');
assert.equal(run.status, 0, 'the number call should succeed: ' + (out + err).slice(-500));

// 1. stdout is the number alone: one line, only digits, and it is the last thing a caller needs to look at
const lines = out.split('\n').filter((l) => l.trim() !== '');
assert.equal(lines.length, 1, 'stdout must carry one line and nothing else, got: ' + JSON.stringify(lines));
assert.match(lines[0], /^\d+$/, 'and that line must be the number itself, got: ' + JSON.stringify(lines[0]));

// 2. the commentary is not lost - it is on stderr, where a pipe cannot take it for the number
assert.match(err, /refs\/claims\//, 'the commentary should still be reported, on stderr: ' + err.slice(-400));

// 3. the number it printed is the one it claimed - the claim the stub was asked to create names the same number
const calls = JSON.parse(fs.readFileSync(log, 'utf8'));
const created = calls.filter((c) => c.path.endsWith('/git/refs') && c.method === 'POST')
  .map((c) => (c.body || {}).ref || '').filter((r) => r.startsWith('refs/claims/'));
assert.ok(created.includes('refs/claims/' + lines[0]),
  'the number on stdout should be the number it claimed, claims were: ' + JSON.stringify(created));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round 12712: --number prints the number alone on stdout, its commentary on stderr, and claims the number it printed');
