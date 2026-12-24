// Round 13157 (w4), from main: --number prints the number alone, so the claim-reads diagnostic goes to stderr.
//
// Round 13131 added a line inside claims_now(), and --number calls that before it prints the number, so the diagnostic
// arrived on stdout above the number: the one thing a caller reads to get its round number was the one thing that moved.
// w9 hit it at 06:47, exited without a number, and its claim was already made.
//
// This drives the real command twice against the API stub, with one claim cache shared between the runs. The first run
// reads every claim from the stub, the second serves what the first remembered - so both branches of "if read or cached"
// are exercised, which is the branch this round moved. Each run asserts the shape of each stream, not a sentence.
// GUARD-BUDGET: 60 s - two whole --number calls against the stub.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claim-reads-'));
const log = path.join(tmp, 'calls.json');
const cache = path.join(tmp, 'claim-cache.json');

// the highest round the ledger records, so the claim staged below is one the allocator will actually consider
const ledger = execFileSync('git', ['show', 'origin/main:rounds/NUMBERS.md'], { cwd: ROOT, encoding: 'utf8' });
const numbers = (ledger.match(/^\| (\d+) \|/gm) || []).map((l) => Number(l.split('|')[1].trim()));
const top = Math.max(...numbers.filter((n) => n < 100000));
const staged = {};
staged[String(top + 1)] = 'number ' + (top + 1) + ' claimed 2026-12-19T00:00:00Z by w13 - another lane holds it [id x]';

function number_run() {
  return spawnSync('python3', [LAND, '--number', '--lane', 'w4', '--why', 'the shape of this output'], {
    cwd: ROOT, encoding: 'utf8', timeout: 100000,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_LAND_REEXEC: '1', VP_LAND_API_STUB: STUB,
      VP_LAND_API_STUB_LOG: log, VP_LAND_API_STUB_MAIN: 'a'.repeat(40),
      VP_LAND_API_STUB_CLAIMS: JSON.stringify(staged), VP_CLAIM_CACHE: cache },
  });
}

// 1. the run that reads every claim from the API: stdout is the number and nothing else
{
  const r = number_run();
  const out = String(r.stdout || ''), err = String(r.stderr || '');
  assert.equal(r.status, 0, 'the number call should succeed: ' + (out + err).slice(-500));
  const lines = out.split('\n').filter((l) => l.trim() !== '');
  assert.equal(lines.length, 1, 'stdout must carry one line and nothing else, got: ' + JSON.stringify(lines));
  assert.match(lines[0], /^\d+$/, 'and that line must be the number itself, got: ' + JSON.stringify(lines[0]));
  assert.doesNotMatch(out, /claim reads/, 'and the claim-reads diagnostic is not on stdout: ' + JSON.stringify(out));
  assert.match(err, /claim reads - \d+ claim\(s\): \d+ read from GitHub/, 'it is on stderr instead: ' + err.slice(-400));
}

// 2. the run that is served from the cache - the branch that had to keep its line, on the stream a caller does not read
{
  const r = number_run();
  const out = String(r.stdout || ''), err = String(r.stderr || '');
  assert.equal(r.status, 0, 'the second number call should succeed: ' + (out + err).slice(-500));
  const lines = out.split('\n').filter((l) => l.trim() !== '');
  assert.equal(lines.length, 1, 'stdout is still one line when the cache answers: ' + JSON.stringify(lines));
  assert.match(lines[0], /^\d+$/, 'and it is still the number: ' + JSON.stringify(lines[0]));
  assert.match(err, /\d+ read from GitHub, [1-9]\d* served from the cache/, 'and the cache branch did print its line, on stderr: ' + err.slice(-400));
}

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* already gone */ }
console.log('PASS --number prints the number alone on stdout, and the claim-reads line is on stderr on both branches');
