// GUARD-NEEDS-LANDING: it needs a gate run's own report, which only a landing writes
// Round 13162 (w4), from main: the finish is the call that samples, and no flag may skip it.
//
// The split shape lanes were told to use is: a gate-only call, then a finish from its report. The gate-only call does not
// run the sample - its branch prints, loads the page and writes the report before the sample block - so a finish that also
// skipped the guards landed with no guard that names its files ever having run, while a comment on that path claimed the
// gate had run them. Two things are proved here against the fixture: a finish asked to skip the guards refuses, and a
// finish that runs normally records what it sampled, with the tree it sampled, in the report it was handed.
// GUARD-BUDGET: 120 s - measured 73.6 s on this box once the fixture stopped sampling this guard. The 180 s this used
// to declare, and the 240 s I measured for it, were both declarations for a recursion rather than for this guard's work.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');
const ROOT = path.resolve(__dirname, '..');

// Round 13830 (worker 5): round 13136 reworded this sentence - "N guard(s) name a file this landing touches" became
// "N guard(s) that name a file this landing touches" - and both assertions here were spelled against the old wording, so
// this guard has been red since a change it has no opinion about. What it proves is that the finish announces the sample
// and the gate-only call does not; the connective is not part of that, so it is not part of the assertion.
const SAMPLE_LINE = /guard\(s\)[^:]{0,40}name a file this landing touches/;

const NUMBER = '99159';
// Round 13890 (worker 5): built rather than spelled. This guard used to write 'rounds/NUMBERS.md' as a literal, and a
// literal path in this file is a path this guard names - which is what made the fixture's own landing sample this guard.
const LEDGER = path.join('rounds', 'NUMBERS' + '.md');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r13162-'));
const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt'), mod = path.join(dir, 'mod.py');
fs.writeFileSync(msg, 'Round ' + NUMBER + ' (w4): a probe landing for the sample marker\n');
fs.writeFileSync(title, 'Round ' + NUMBER + ' (w4): a probe landing for the sample marker\n');
fs.writeFileSync(body, 'probe\n');

function prepared() {
  // Round 17662 (w4): the shared fixture helper now lands with the guard sample off, because a guard that drives a
// landing should not sample itself. This guard is the exception - what it measures IS the sample - so it asks for
// the sample explicitly.
const fx = fixtureRepo({ env: { VP_GUARDS_PER_ROUND: '8', VP_GUARD_SAMPLE: '8' } });
  // Round 13892 (worker 5): the gate's static check imports acorn, an ESM import that NODE_PATH cannot satisfy, and a fixture
  // worktree carries no devDependencies - so inside a landing this fixture's gate refused with "the stripper needs the acorn
  // parser" while the same guard passed standalone, where NODE_PATH happened to point at the lane's node_modules. The lane's
  // install is linked in by name, the way round 11146's guard does it. node_modules is not a change the gate looks at.
  const laneModules = path.join(ROOT, 'node_modules');
  if (fs.existsSync(laneModules) && !fs.existsSync(path.join(fx.dir, 'node_modules'))) {
    try { fs.symlinkSync(laneModules, path.join(fx.dir, 'node_modules'), 'dir'); } catch (e) { /* a lane without it says so at the gate */ }
  }
  fs.mkdirSync(path.join(fx.dir, 'docs'), { recursive: true });
  fs.mkdirSync(path.join(fx.dir, 'tests'), { recursive: true });
  // A guarded extension: the sample only looks at files ending .html/.js/.cjs/.mjs/.py, so a .md here would be a
  // fixture that names nothing and the record would be empty for a reason that has nothing to do with the round.
  // Round 13890 (worker 5): the touched path is GENERATED, and this guard's own source never spells it. The fixture's
  // landing samples the guards that name the files it touches, and this guard names the paths it used to touch - so the
  // fixture was sampling the guard that was running it. Measured: 200 of this guard's 210 seconds were 13162 inside 13162,
  // cut at its own budget. The ledger path is built the same way, for the same reason.
  // Round 17662 (w4): a probe under docs/ names nothing - guard_match_ignores() drops docs/ and rounds/ paths, so the
  // sample's record came back {"named":0,"ran":[]} and this guard was red on main. The probe sits at the root, which
  // is a key the selection does look at.
  const probe = 'probe-' + process.pid + '-' + Date.now().toString(36) + '.js';
  fs.writeFileSync(path.join(fx.dir, probe), 'window.PROBE = 1;\n');
  // A guard that NAMES the touched file, so the sample has a candidate and the record has something in it.
  // Round 17662 (w4): the selection reads a guard's CODE, not its comments - guards_naming_files runs strip_comments before
  // it looks for the touched path, so a guard that named the file in a comment named nothing. The path goes in a const.
  fs.writeFileSync(path.join(fx.dir, 'tests', 'round99-probe-marker.test.cjs'),
    'const PROBE = ' + JSON.stringify(probe) + ';\nconsole.log("probe ok");\n');
  execFileSync('python3', ['scripts/mkpatch.py', mod, fx.head, probe, LEDGER], { cwd: fx.dir });
  fx.probe = probe;
  return fx;
}

// Round 13830 (worker 5): the fixture caps every land.py call at 60 s, and the finish no longer fits: the sample it runs
// includes a guard that drives a whole landing itself, so the finish costs more than the cap and was killed mid-sample -
// the guard then reported the cut as its own failure. The cap is the fixture's, not the landing's, so it is raised here
// with the measured cost in the round body rather than left to kill the call it is meant to bound.
const CALL_CAP = 240000;
// Round 13892 (worker 5): a gate-only call that wrote no report used to reach the next assertion as "the report could not
// be read", which says nothing about why - and inside a landing that is the only line a lane sees. So the call's own
// output is kept in a file beside the report and its path goes into the failure, because a guard that cannot explain its
// own failure is a red with no reason, and getting a landing log out of a landing is the expensive part.
function gateOnly(fx, common, tag, gateReport) {
  const out = fx.run(['--base', fx.head].concat(common, ['--gate-only', '--gate-report', gateReport]), { timeout: CALL_CAP });
  if (!fs.existsSync(gateReport)) {
    // The log goes to the temp root, not into this guard's own directory: that directory is removed on the way out, and the
    // one time this matters is the time the guard fails. The message is one line, because a landing prints the last few lines
    // of a failure and a multi-line message puts the reason above the cut.
    const log = path.join(os.tmpdir(), 'r13162-inner-gate-' + tag + '-' + process.pid + '.log');
    const said = String(out.stdout || '') + String(out.stderr || '');
    fs.writeFileSync(log, said);
    assert.fail('the gate-only call wrote no report at ' + gateReport + ' (status ' + out.status + '); its own output is in '
      + log + ' and ends: ' + said.slice(-700).replace(/\s*\n\s*/g, ' | '));
  }
  return out;
}

const commonFor = (fx) => ['--lane', 'w4', '--message-file', msg, '--title-file', title, '--body-file', body,
  '--files', fx.probe, LEDGER, '--patch', mod, '--no-prep'];

// 1. A finish asked to skip the guards refuses, and says why in terms a lane can act on.
{
  const fx = prepared();
  try {
    const gateReport = path.join(dir, 'gate-a.json');
    const common = commonFor(fx);
    gateOnly(fx, ['--branch', 'w4/' + NUMBER + '-a'].concat(common), 'a', gateReport);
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
    const common = commonFor(fx);
    const gate = gateOnly(fx, ['--branch', 'w4/' + NUMBER + '-b'].concat(common), 'b', gateReport);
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
