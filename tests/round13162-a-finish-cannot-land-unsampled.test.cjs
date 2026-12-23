// GUARD-NEEDS-LANDING: it needs a gate run's own report, which only a landing writes
// Round 13162 (w4), from main: the finish is the call that samples, and no flag may skip it.
//
// The split shape lanes were told to use is: a gate-only call, then a finish from its report. The gate-only call does not
// run the sample - its branch prints, loads the page and writes the report before the sample block - so a finish that also
// skipped the guards landed with no guard that names its files ever having run, while a comment on that path claimed the
// gate had run them. Two things are proved here against the fixture: a finish asked to skip the guards refuses, and a
// finish that runs normally records what it sampled, with the tree it sampled, in the report it was handed.
// GUARD-BUDGET: 90 s - a gate-only call and a finish, each a whole landing against the stub.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const NUMBER = '99159';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r13162-'));
const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt'), mod = path.join(dir, 'mod.py');
fs.writeFileSync(msg, 'Round ' + NUMBER + ' (w4): a probe landing for the sample marker\n');
fs.writeFileSync(title, 'Round ' + NUMBER + ' (w4): a probe landing for the sample marker\n');
fs.writeFileSync(body, 'probe\n');

function prepared() {
  const fx = fixtureRepo();
  fs.mkdirSync(path.join(fx.dir, 'docs'), { recursive: true });
  fs.mkdirSync(path.join(fx.dir, 'tests'), { recursive: true });
  // A guarded extension: the sample only looks at files ending .html/.js/.cjs/.mjs/.py, so a .md here would be a
  // fixture that names nothing and the record would be empty for a reason that has nothing to do with the round.
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-marker.js'), 'window.PROBE = 1;\n');
  // A guard that NAMES the touched file, so the sample has a candidate and the record has something in it.
  fs.writeFileSync(path.join(fx.dir, 'tests', 'round99-probe-marker.test.cjs'),
    '// names docs/probe-marker.js\nconsole.log("probe ok");\n');
  execFileSync('python3', ['scripts/mkpatch.py', mod, fx.head, 'docs/probe-marker.js', 'rounds/NUMBERS.md'], { cwd: fx.dir });
  return fx;
}

const common = ['--lane', 'w4', '--message-file', msg, '--title-file', title, '--body-file', body,
  '--files', 'docs/probe-marker.js', 'rounds/NUMBERS.md', '--patch', mod, '--no-prep'];

// 1. A finish asked to skip the guards refuses, and says why in terms a lane can act on.
{
  const fx = prepared();
  try {
    const gateReport = path.join(dir, 'gate-a.json');
    fx.run(['--branch', 'w4/' + NUMBER + '-a', '--base', fx.head].concat(common, ['--gate-only', '--gate-report', gateReport]));
    const out = fx.run(['--from-gate', gateReport].concat(common, ['--no-guards']));
    const said = (out.stdout || '') + (out.stderr || '');
    assert.notEqual(out.status, 0, 'a finish with --no-guards refuses rather than landing unsampled: ' + said.slice(-600));
    assert.match(said, /--no-guards would land tree [0-9a-f]{8} with no guard that names its files ever having run/,
      'and names the tree it would have landed: ' + said.slice(-600));
    assert.match(said, /the gate-only call does not sample/, 'and says which call can: ' + said.slice(-600));
    assert.doesNotMatch(said, /LANDED commit=/, 'and nothing landed: ' + said.slice(-300));
  } finally {
    try { fx.cleanup(); } catch (e) { /* already gone */ }
  }
}

// 2. A finish that runs normally samples, and records what it ran in the report it was handed - the case that ACCEPTS.
{
  const fx = prepared();
  try {
    const gateReport = path.join(dir, 'gate-b.json');
    const gate = fx.run(['--branch', 'w4/' + NUMBER + '-b', '--base', fx.head].concat(common, ['--gate-only', '--gate-report', gateReport]));
    const gateSaid = (gate.stdout || '') + (gate.stderr || '');
    assert.doesNotMatch(gateSaid, /guard\(s\) name a file this landing touches/,
      'the gate-only call itself runs no sample, which is the fact this round is built on: ' + gateSaid.slice(-400));
    const out = fx.run(['--from-gate', gateReport].concat(common));
    const said = (out.stdout || '') + (out.stderr || '');
    assert.match(said, /guard\(s\) name a file this landing touches/, 'the finish runs the sample: ' + said.slice(-600));
    assert.match(said, /the gate report records what this sample ran/, 'and says it recorded it: ' + said.slice(-600));
    const rep = JSON.parse(fs.readFileSync(gateReport, 'utf8'));
    assert.ok(rep.sample && rep.sample.tree, 'the report carries a record: ' + JSON.stringify(Object.keys(rep)));
    assert.ok((rep.sample.ran || []).some((r) => /round99-probe-marker/.test(r)),
      'naming the guard that names the touched file, so the sample really ran: ' + JSON.stringify(rep.sample.ran));
  } finally {
    try { fx.cleanup(); } catch (e) { /* already gone */ }
  }
}

try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* already gone */ }

console.log('PASS a finish cannot skip the sample, and the finish that runs it records what it ran and on which tree');
