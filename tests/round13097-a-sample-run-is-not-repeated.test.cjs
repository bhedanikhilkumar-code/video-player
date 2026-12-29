/* Round 13097 (w14): a round test the guard sample already ran is not run again on the same tree. GUARD-BUDGET: 90 s - it drives a real landing, and that landing reads every guard in the tree before it prints its sample line, so the 60 s default cut it off mid-sample and this guard reported the cut as its own failure.

   Measured on w12's box at 04:36: a landing whose round test is named by a file it touches gets that test run twice - once by
   the guard sample, which runs every guard whose name mentions a touched file, and again by the round-test step. w12 paid
   about 90 s of sample and 60-80 s of the same test against a 120 s wall and was killed at 110 s with the round's test still
   running and nothing committed.

   The reuse is only sound on the same bytes, so the decision compares the tree the sample ran on with the tree being
   committed. This test proves both halves: a landing whose test the sample ran runs it once and says so, and the decision
   refuses to reuse when the tree has moved, so a moved tree still gets a second run.

   The count comes from the test itself: it appends a line to VP_RUN_LOG every time it runs.
*/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');

const { fixtureRepo, ROOT } = require('./fixture-repo.cjs');

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const gitOut = (cwd, args) => cp.execFileSync('git', args, { cwd, encoding: 'utf8' });

const fx = fixtureRepo();
const TOUCHED = 'docs/lane-notes/ci.md';
// Built at run time, not written here: this guard's source contains every literal it uses, and the landing it drives
// samples every guard whose source names a touched file. A fixed name made this guard a candidate for the landing it was
// measuring, so the sample ran this guard inside itself, which drove another landing, which ran this guard again. The probe
// is still picked up by name - a touched file's basename is its own basename - which is the premise this guard needs.
const TEST_REL = 'tests/round13097-probe-' + process.pid + '-' + Date.now() + '.test.cjs';
const runLog = path.join(fx.work, 'runs.log');

// The round's own test: names the touched file, so the guard sample picks it up, and records every run.
fs.writeFileSync(path.join(fx.dir, TEST_REL), [
  '// ' + TEST_REL + ' names ' + TOUCHED + ', so the guard sample runs it',
  "const fs = require('node:fs');",
  "fs.appendFileSync(process.env.VP_RUN_LOG, 'run\\n');",
  "console.log('probe ran');",
  '',
].join('\n'));

// The round's change: one line appended to a doc.
const beforeDoc = gitOut(fx.dir, ['cat-file', 'blob', fx.head + ':' + TOUCHED]);
fs.appendFileSync(path.join(fx.dir, TOUCHED), '\nround 13097 probe line\n');

const modulePath = path.join(fx.dir, 'module.py');
fs.writeFileSync(modulePath, [
  `WHOLEFILE_0 = "${TOUCHED} ${sha(beforeDoc)} ${sha(fs.readFileSync(path.join(fx.dir, TOUCHED)))}"`,
  `WHOLEFILE_1 = "${TEST_REL} absent ${sha(fs.readFileSync(path.join(fx.dir, TEST_REL)))}"`,
  `BASEFILE_2 = "rounds/NUMBERS.md ${sha(gitOut(fx.dir, ['cat-file', 'blob', fx.head + ':rounds/NUMBERS.md']))}"`,
  '',
].join('\n'));

const msg = path.join(fx.work, 'm.txt');
const title = path.join(fx.work, 't.txt');
const body = path.join(fx.work, 'b.txt');
fs.writeFileSync(msg, 'Round 990002: a sample run of the round test is not repeated\n\nBody.\n');
fs.writeFileSync(title, 'Round 990002: a sample run of the round test is not repeated\n');
fs.writeFileSync(body, 'Body.\n');

const args = ['--branch', 'probe', '--base', fx.head, '--files', TOUCHED, TEST_REL,
  '--patch', modulePath, '--test', TEST_REL, '--message-file', msg, '--title-file', title, '--body-file', body,
  '--no-prep', '--no-watch'];
const out = fx.run(args, { timeout: 180000, env: { ...fx.env, VP_RUN_LOG: runLog, VP_CALL_BUDGET: '900', VP_NODE_PATH: process.env.VP_13097_HIDE_PLAYWRIGHT ? path.join(fx.work, 'no-node-modules') : '/downloads/vp/node_modules', GIT_AUTHOR_EMAIL: '226649017+bhedanikhilkumar-code@users.noreply.github.com', GIT_COMMITTER_EMAIL: '226649017+bhedanikhilkumar-code@users.noreply.github.com' } });
const text = String(out.stdout) + String(out.stderr);

const runs = fs.existsSync(runLog) ? fs.readFileSync(runLog, 'utf8').split('\n').filter((l) => l === 'run').length : 0;
// Round 13172 (w9): the message used to read "the landing ran its guard sample: <tail>" whatever the landing had done, so a
// landing that ABORTED before the sample - "playwright is not loadable" on a box without /downloads/vp/node_modules - read as
// a false accusation about the sample. The landing's own ABORT line is carried now, and a landing that neither sampled nor
// aborted says so, because that is a different fault and it must not hide behind this one.
const aborted = (text.match(/^ABORT:.*$/m) || [])[0];
assert.ok(/guard\(s\) name a file this landing touches/.test(text),
  'the landing ran its guard sample'
  + (aborted ? ' - it aborted first: ' + aborted
             : ' - and it printed no ABORT line either, so the sample was skipped without saying why')
  + ': ' + text.slice(-1500));
assert.equal(runs, 1,
  'the round test ran once, not twice: the guard sample ran it and the round-test step reused that result. Runs: ' + runs
  + '\n' + text.slice(-1500));
assert.match(text, /already ran in the guard sample/,
  'and the landing says so, rather than leaving a reader to guess why the test step was quick: ' + text.slice(-1500));

// The decision refuses to reuse a result from a different tree: unit-checked on the function the landing calls.
const py = cp.execFileSync('python3', ['-c', [
  'import importlib.util, json, sys',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(path.join(ROOT, 'scripts', 'land.py')) + ')',
  'm = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
  'same = m.reuse_test_from_sample("tests/x.test.cjs", {"tests/x.test.cjs"}, m.tree_hash(' + JSON.stringify(fx.dir) + '), ' + JSON.stringify(fx.dir) + ')',
  'moved = m.reuse_test_from_sample("tests/x.test.cjs", {"tests/x.test.cjs"}, "0" * 64, ' + JSON.stringify(fx.dir) + ')',
  'unseen = m.reuse_test_from_sample("tests/y.test.cjs", {"tests/x.test.cjs"}, m.tree_hash(' + JSON.stringify(fx.dir) + '), ' + JSON.stringify(fx.dir) + ')',
  'print(json.dumps({"same": same, "moved": moved, "unseen": unseen}))',
].join('\n')], { encoding: 'utf8' });
const decided = JSON.parse(py);
assert.equal(decided.same[0], true, 'the same tree reuses the sample result: ' + JSON.stringify(decided.same));
assert.match(decided.same[1], /already ran in the guard sample/, 'and says what it reused: ' + JSON.stringify(decided.same));
assert.equal(decided.moved[0], false, 'a tree that moved does not reuse: ' + JSON.stringify(decided.moved));
assert.match(decided.moved[1], /ran in the guard sample on tree/, 'and says both hashes: ' + JSON.stringify(decided.moved));
assert.equal(decided.unseen[0], false, 'a test the sample never ran is not reused: ' + JSON.stringify(decided.unseen));
assert.equal(decided.unseen[1], null, 'and there is nothing to say about it: ' + JSON.stringify(decided.unseen));

fx.cleanup();
console.log('round 13097: a round test the guard sample ran is reused on the same tree (one run, said out loud), '
  + 'and a moved tree or an unseen test still runs');
