// GUARD-NEEDS-LANDING: it drives scripts/prepush-check.sh against a landing's own tree
// GUARD-BUDGET: 120 s - this guard runs the real gate three times (once to prove the phases, once to take them from the
// log, once to prove a changed tree cannot take them), and the gate is 24 to 29 s a run on this box.
// Round 11146 (worker 4, from main). w15 lost six attempts and w19 two to a gate that costs about 34 s idle and four to
// five times that on a contended box: the call dies at the 120 s wall just before the report is written, and the next
// attempt pays for the static checks again to get back where it was.
//
// The gate's expensive phases now record themselves as they finish, keyed by a hash of the tree they ran against, and a
// later run takes the ones already proved FOR THIS TREE. A log that could be handed another tree's results would be worse
// than no log, so the hash is part of every line - and that is the case this guard drives, not just the happy one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
// The guard runs the gate on a clean worktree of origin/main, not on the landing's own tree: a round's changes are
// unauthored removals until its patch module declares them, and this guard is about the gate's phases, not that diff.
const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-guard-wt-'));
execFileSync('git', ['worktree', 'add', '--detach', wt, 'origin/main'], { cwd: root, encoding: 'utf8', stdio: 'ignore' });
// A clean worktree has nothing to gate - the script says so and stops - so the guard gives it one line of change to
// gate. Additions only: a removal without a patch module is refused, and that refusal is not what this guard is about.
fs.appendFileSync(path.join(wt, 'docs', 'guard-discipline.md'), '\n<!-- phase guard: one line of change to gate -->\n');
// Round 13822 (worker 5): round 13385 made the gate refuse ANY changed file no patch module declares, additions included,
// and this guard handed its worktree one added line with no module behind it - so the gate refused a tree that is not what
// this guard is about. The change is now declared the way a landing declares its own, from a file outside the worktree so it
// cannot move the tree hash the phases are keyed by.
const decl = path.join(os.tmpdir(), 'phase-guard-decl-' + process.pid + '.py');
fs.writeFileSync(decl, '# declares docs/guard-discipline.md, the one line this guard adds to the tree it gates\n');
// The worktree is origin/main, which does not carry this round's prepush-check.sh yet - so the guard puts the round's own
// script in it. Testing the landed script against a tree it did not come from would prove the wrong file.
fs.copyFileSync(path.join(root, 'scripts', 'prepush-check.sh'), path.join(wt, 'scripts', 'prepush-check.sh'));
// Round (w27): a round that changes the gate itself - which is how the absent-pair fix lands - copies a script the
// worktree of origin/main does not have, and the gate then reads that file as a change no patch module declares:
// "your worktree has changes this patch did not make: scripts/prepush-check.sh". The guard is about the phases, not that
// diff, so when the copied script differs from the base's the declaration names it as a whole-file pair - the same way a
// bundle round declares a file it rewrites wholesale - and the guard goes on testing what it says it tests.
{
  const crypto = require('node:crypto');
  const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
  const baseGate = execFileSync('git', ['cat-file', 'blob', 'origin/main:scripts/prepush-check.sh'], { cwd: root });
  const roundGate = fs.readFileSync(path.join(wt, 'scripts', 'prepush-check.sh'));
  if (sha(baseGate) !== sha(roundGate)) {
    fs.appendFileSync(decl, 'WHOLEFILE_9 = "scripts/prepush-check.sh ' + sha(baseGate) + ' ' + sha(roundGate) + '"\n');
  }
}
const log = path.join(os.tmpdir(), 'phase-guard-' + process.pid + '.log');
// Round NUMBER (w16): the gate's static check imports acorn from node_modules, and a worktree of origin/main carries no
// devDependencies - so this guard refused every time on "the stripper needs the acorn parser" and read as a defect on
// main. NODE_PATH does not help an ESM import, which is why the two absolute paths here never did anything; the parser
// has to be resolvable from the worktree itself. The lane's own node_modules is linked in, and a lane without it says so
// rather than accusing main.
// The gate needs two things a clean worktree never has: acorn for the stripper and playwright for the page check. The
// lane keeps them in different places, so every package either of them carries is linked into the worktree by name.
const depDirs = [path.join(root, 'node_modules'), '/tmp/vp-test-tools/node_modules'].filter((d) => fs.existsSync(d));
const have = (name) => depDirs.some((d) => fs.existsSync(path.join(d, name)));
if (!have('acorn') || !have('playwright')) {
  console.log('SKIP this lane is missing acorn or playwright, so the gate cannot run its checks here');
  execFileSync('git', ['worktree', 'remove', '--force', wt], { cwd: root, stdio: 'ignore' });
  process.exit(0);
}
fs.mkdirSync(path.join(wt, 'node_modules'), { recursive: true });
for (const d of depDirs) {
  for (const name of fs.readdirSync(d)) {
    if (name.startsWith('.')) continue;
    try { fs.symlinkSync(path.join(d, name), path.join(wt, 'node_modules', name), 'dir'); } catch (e) {}
  }
}
const env = { ...process.env };

const runGate = () => {
  const started = Date.now();
  const out = execFileSync('sh', ['scripts/prepush-check.sh', '--repo', '.', '--with-load', '--phase-log', log, '--', decl],
    { cwd: wt, encoding: 'utf8', env });
  return { out, seconds: (Date.now() - started) / 1000 };
};

// 1. The first run proves both phases and records them, keyed by the tree it ran against.
const first = runGate();
assert.match(first.out, /the page also loads: PASS/, 'the first run proves the page load: ' + first.out.slice(-300));
assert.match(first.out, /the offline shell: PASS/, 'and the offline shell');
const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
// Round 14817 (lane queue): the static suite and the card-toast check record themselves now too, so the log carries four
// phases for a --with-load run. The set is named rather than counted, so a phase added later has to be declared here.
const want = ['load', 'shell', 'static', 'cards'];
assert.equal(lines.length, want.length, 'and records exactly these phases, ' + want.join(', ') + ': ' + JSON.stringify(lines));
for (const name of want) {
  assert.ok(lines.some((l) => l.startsWith('phase ' + name + ' ok ') && / [0-9a-f]{64}$/.test(l)),
    'the ' + name + ' phase is recorded with the tree hash on the line: ' + JSON.stringify(lines));
}

// 2. The same tree again takes both from the log instead of running them, and says so.
const second = runGate();
assert.match(second.out, /the page also loads: already proved for this tree/, 'the second run takes the load phase from the log');
assert.match(second.out, /the offline shell: already proved for this tree/, 'and the shell phase');
assert.ok(second.seconds < first.seconds - 5,
  'and it is meaningfully faster: ' + second.seconds.toFixed(1) + ' s against ' + first.seconds.toFixed(1) + ' s');

// 3. A tree that changed cannot use the log. This is the case that matters: a resume handed another tree's results would
// be worse than no resume at all.
const probe = path.join(wt, 'zz-phase-guard-probe.tmp');
fs.writeFileSync(probe, 'a different tree\n');
try {
  const third = runGate();
  assert.doesNotMatch(third.out, /already proved for this tree/,
    'a changed tree re-runs the phases rather than taking the log\'s word: ' + third.out.slice(-300));
  assert.match(third.out, /the page also loads: PASS/, 'and proves the page load itself again');
} finally {
  fs.unlinkSync(probe);
}
fs.unlinkSync(log);
fs.unlinkSync(decl);
execFileSync('git', ['worktree', 'remove', '--force', wt], { cwd: root, stdio: 'ignore' });

console.log('round11146: the gate records its phases against the tree, takes them back on a resume, and refuses another tree\'s');
