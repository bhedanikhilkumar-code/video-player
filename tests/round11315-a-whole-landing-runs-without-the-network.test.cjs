// Round 11315 (worker 4), from main. 11311 landed with a crash on its first real use - declare_ledger_in_module took
// args.patch as a path and args.patch is a list - and no guard caught it, because no guard could drive a whole landing: every
// path past the early checks calls the GitHub API, and a test cannot carry the repository token.
//
// land.py takes a module path in VP_LAND_API_STUB and calls it instead of the network, through both doors - api() and the
// graphql() that createCommitOnBranch goes through. This guard drives one whole landing with it: prep, row, gate, commit,
// pull request, merge and the finish proof. What it pins is the file list the commit was built from - the round's row and
// exactly the files the plan named - and the crash that shipped in 11311 not happening on the way.
//
// The ledger and the probe doc are restored in a finally block, so a red run leaves nothing behind.
const assert = require('node:assert/strict');
const { spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const LEDGER = path.join(root, 'rounds', 'NUMBERS.md');
const PROBE = path.join(root, 'docs', 'probe-seam.md');
const original = fs.readFileSync(LEDGER, 'utf8');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-'));
const NUMBER = '99103';
const msg = path.join(dir, 'm.txt');
const calls = path.join(dir, 'calls.json');
const mod = path.join(dir, 'mod.py');
fs.writeFileSync(msg, 'Round ' + NUMBER + ' (w4): a probe landing for the seam\n');
fs.writeFileSync(path.join(dir, 't.txt'), 'Round ' + NUMBER + ' (w4): a probe landing for the seam\n');
fs.writeFileSync(path.join(dir, 'b.txt'), 'probe\n');
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

try {
  fs.writeFileSync(PROBE, 'a doc line\n');
  execFileSync('python3', ['scripts/mkpatch.py', mod, head, 'docs/probe-seam.md', 'rounds/NUMBERS.md'], { cwd: root });

  const run = spawnSync('python3', ['scripts/land.py', '--branch', 'w4/' + NUMBER + '-seam-probe', '--base', head,
    '--lane', 'w4', '--message-file', msg, '--title-file', path.join(dir, 't.txt'), '--body-file', path.join(dir, 'b.txt'),
    '--files', 'docs/probe-seam.md', 'rounds/NUMBERS.md', '--patch', mod, '--no-prep'], {
    cwd: root, encoding: 'utf8', timeout: 100000,
    env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1', VP_LAND_API_STUB: path.join(root, 'tests', 'fixtures', 'land-api-stub.py'),
      VP_LAND_API_STUB_MAIN: head, VP_LAND_API_STUB_LOG: calls }) });
  const out = (run.stdout || '') + (run.stderr || '');

  assert.match(out, /LANDED commit=/, 'the landing reached its finish line: ' + out.slice(-500));
  assert.match(out, /PR #1/, 'and a pull request came back from the stub: ' + out.slice(-500));
  assert.doesNotMatch(out, /stat: path should be string/, 'the list-shape crash is gone: ' + out.slice(-400));
  const rows = fs.readFileSync(LEDGER, 'utf8').split('\n').filter((l) => l.startsWith('| ' + NUMBER + ' '));
  assert.equal(rows.length, 1, 'the round keeps exactly one row: ' + JSON.stringify(rows));
  const seen = JSON.parse(fs.readFileSync(calls, 'utf8'));
  const commitCall = seen.filter((c) => c.path.endsWith('/graphql')).pop();
  assert.ok(commitCall, 'the commit went through graphql: ' + JSON.stringify(seen.map((c) => c.path).slice(-4)));
  const body = JSON.stringify(commitCall.body);
  assert.match(body, /docs\/probe-seam\.md/, 'the commit carries the file the plan named: ' + body.slice(0, 300));
  assert.match(body, /rounds\/NUMBERS\.md/, 'and the round\'s own row: ' + body.slice(0, 300));

  console.log('PASS a whole landing runs against the stub to its finish line, the row is in the commit, and the 11311 crash is gone');
} finally {
  fs.writeFileSync(LEDGER, original);
  try { fs.unlinkSync(PROBE); } catch (e) { /* absent is fine */ }
}
