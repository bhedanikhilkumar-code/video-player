// Round 11315 (worker 4), from main. 11311 landed with a crash on its first real use - declare_ledger_in_module took
// args.patch as a path and args.patch is a list - and no guard caught it, because no guard could drive a whole landing: every
// path past the early checks calls the GitHub API, and a test cannot carry the repository token.
//
// land.py takes a module path in VP_LAND_API_STUB and calls it instead of the network, through both doors - api() and the
// graphql() that createCommitOnBranch goes through. This guard drives one whole landing with it: prep, row, gate, commit,
// pull request, merge and the finish proof. What it pins is the file list the commit was built from - the round's row and
// exactly the files the plan named - and the crash that shipped in 11311 not happening on the way.
//
// Round 13055 (w4): the landing used to run in the live tree, so the gate saw whatever the caller had uncommitted. A landing's
// own tree is never clean, and a round that touches scripts/land.py could not pass its own sample because of it - the guard
// was measuring the caller's hygiene rather than the thing it names. It now lands in the fixture repo (12818): a repository of
// the guard's own, on origin/main, with the network stubbed and nothing writable shared with the live tree.
// GUARD-BUDGET: 120 s - this guard drives a whole landing: the fixture repo, a gate, a commit, a pull request and a merge.
// Measured at 22.7 s alone on a quiet box; the budget is the measurement plus room for a sweep running beside it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const NUMBER = '99103';
const fx = fixtureRepo();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-'));
const msg = path.join(dir, 'm.txt');
const title = path.join(dir, 't.txt');
const body = path.join(dir, 'b.txt');
const mod = path.join(dir, 'mod.py');
fs.writeFileSync(msg, 'Round ' + NUMBER + ' (w4): a probe landing for the seam\n');
fs.writeFileSync(title, 'Round ' + NUMBER + ' (w4): a probe landing for the seam\n');
fs.writeFileSync(body, 'probe\n');

try {
  fs.mkdirSync(path.join(fx.dir, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-seam.md'), 'a doc line\n');
  execFileSync('python3', ['scripts/mkpatch.py', mod, fx.head, 'docs/probe-seam.md', 'rounds/NUMBERS.md'], { cwd: fx.dir });

  const run = fx.run(['--branch', 'w4/' + NUMBER + '-seam-probe', '--base', fx.head, '--lane', 'w4',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'docs/probe-seam.md', 'rounds/NUMBERS.md', '--patch', mod, '--no-prep']);
  const out = (run.stdout || '') + (run.stderr || '');

  assert.match(out, /LANDED commit=/, 'the landing reached its finish line: ' + out.slice(-700));
  assert.match(out, /PR #1/, 'and a pull request came back from the stub: ' + out.slice(-500));
  assert.doesNotMatch(out, /stat: path should be string/, 'the list-shape crash is gone: ' + out.slice(-400));
  const rows = fs.readFileSync(path.join(fx.dir, 'rounds', 'NUMBERS.md'), 'utf8').split('\n').filter((l) => l.startsWith('| ' + NUMBER + ' '));
  assert.equal(rows.length, 1, 'the round keeps exactly one row: ' + JSON.stringify(rows));
  const seen = fx.calls();
  const commitCall = seen.filter((c) => String(c.path).endsWith('/graphql')).pop();
  assert.ok(commitCall, 'the commit went through graphql: ' + JSON.stringify(seen.map((c) => c.path).slice(-4)));
  const sent = JSON.stringify(commitCall.body);
  assert.match(sent, /docs\/probe-seam\.md/, 'the commit carries the file the plan named: ' + sent.slice(0, 300));
  assert.match(sent, /rounds\/NUMBERS\.md/, 'and the round\'s own row: ' + sent.slice(0, 300));

  console.log('PASS a whole landing runs against the stub to its finish line, the row is in the commit, and the 11311 crash is gone');
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* already gone */ }
}
