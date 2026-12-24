// GUARD-NEEDS-LANDING: it needs a gate run's own report, which only a landing writes
// Round 13162 (w4), from main: the finish is the call that samples, and no flag may skip it.
//
// The split shape lanes were told to use is: a gate-only call, then a finish from its report. The gate-only call does not
// run the sample - its branch prints, loads the page and writes the report before the sample block - so a finish that also
// skipped the guards landed with no guard that names its files ever having run, while a comment on that path claimed the
// gate had run them. Two things are proved here against the fixture: a finish asked to skip the guards refuses, and a
// finish that runs normally records what it sampled, with the tree it sampled, in the report it was handed.
// GUARD-BUDGET: 180 s - a gate-only call and a finish, each a whole landing against the stub, and the finish also runs
// a sampled guard that drives a landing of its own. Measured alone on a box at load 0.08 with no chrome: gate 20.8 s,
// finish over 88 s before a 120 s window cut it. Under a loaded box (load 1.8, 454 zombies) the same finish ran past
// 90 s without finishing. The numbers in the round body are the solo ones: a budget raised to cover a starved
// measurement is a budget that lies about the guard.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

// Round 13830 (worker 5): round 13136 reworded this sentence - "N guard(s) name a file this landing touches" became
// "N guard(s) that name a file this landing touches" - and both assertions here were spelled against the old wording, so
// this guard has been red since a change it has no opinion about. What it proves is that the finish announces the sample
// and the gate-only call does not; the connective is not part of that, so it is not part of the assertion.
const SAMPLE_LINE = /guard\(s\)[^:]{0,40}name a file this landing touches/;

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

// Round 13830 (worker 5): the fixture caps every land.py call at 60 s, and the finish no longer fits: the sample it runs
// includes a guard that drives a whole landing itself, so the finish costs more than the cap and was killed mid-sample -
// the guard then reported the cut as its own failure. The cap is the fixture's, not the landing's, so it is raised here
// with the measured cost in the round body rather than left to kill the call it is meant to bound.
const CALL_CAP = 240000;
const common = ['--lane', 'w4', '--message-file', msg, '--title-file', title, '--body-file', body,
  '--files', 'docs/probe-marker.js', 'rounds/NUMBERS.md', '--patch', mod, '--no-prep'];

// 1. A finish asked to skip the guards refuses, and says why in terms a lane can act on.
{
  const fx = prepared();
  try {
    const gateReport = path.join(dir, 'gate-a.json');
    fx.run(['--branch', 'w4/' + NUMBER + '-a', '--base', fx.head].concat(common, ['--gate-only', '--gate-report', gateReport]), { timeout: CALL_CAP });
    const out = fx.run(['--from-gate', gateReport].concat(common, ['--no-guards']), { timeout: CALL_CAP });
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
    const gate = fx.run(['--branch', 'w4/' + NUMBER + '-b', '--base', fx.head].concat(common, ['--gate-only', '--gate-report', gateReport]), { timeout: CALL_CAP });
    const gateSaid = (gate.stdout || '') + (gate.stderr || '');
    assert.doesNotMatch(gateSaid, SAMPLE_LINE,
      'the gate-only call itself runs no sample, which is the fact this round is built on: ' + gateSaid.slice(-400));
    const out = fx.run(['--from-gate', gateReport].concat(common), { timeout: CALL_CAP });
    const said = (out.stdout || '') + (out.stderr || '');
    assert.match(said, SAMPLE_LINE, 'the finish runs the sample: ' + said.slice(-600));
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
