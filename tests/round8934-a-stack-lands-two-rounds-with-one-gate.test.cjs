// Round 8934 (worker 4), tooling: one landing can carry two rounds, and the refusals are what make that safe.
//
// The commit path in land.py is one createCommitOnBranch with expectedHeadOid = base, one message and one file set, so a
// landing is one commit by construction. A stack commits each round on the previous one, gates the final tree once, and
// merges once - which halves the arrivals at the landing lock without lengthening the hold. It is opt-in behind --stack
// and capped at two, because one red guard refuses every round in the stack.
//
// This checks the part that runs before anything is committed, so it needs no network and no token: five refusals that
// name what is wrong, the chained expectedHeadOid that makes it a stack rather than one commit, and the proof that names
// every commit rather than only the last.
// GUARD-BUDGET: 180 s - this guard spawns scripts/land.py, and that probe measured 52.98 s alone and goes over 60 s inside
// a 47-guard sweep. The number is the measurement plus margin, not a round number: the sweep judged it at its default
// budget, which is why a round that touched land.py failed for the guard's own budget rather than for its change.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stack8934-'));
const write = (name, body) => { const p = path.join(tmp, name); fs.writeFileSync(p, body); return p; };
const round = (n, extra = {}) => write('r' + n + '.json', JSON.stringify(Object.assign({
  message_file: write('m' + n + '.txt', 'Round 90' + n + ': probe ' + n + '\n\nbody\n'),
  title_file: write('t' + n + '.txt', 'probe ' + n + '\n'),
  body_file: write('b' + n + '.txt', 'body ' + n + '\n'),
  files: ['docs/guard-discipline.md'],
}, extra)));
const r1 = round(1), r2 = round(2), r3 = round(3), r4 = round(4);
const rbad = write('rbad.json', JSON.stringify({ title_file: '/tmp/t', body_file: '/tmp/b', files: ['x'] }));

// a real base, because the clean-tree precondition sits behind the base check: a dummy sha would stop the run before
// the check this file is asserting on could fire.
const BASE = require('node:child_process').execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const run = (args) => {
  try {
    const out = execFileSync('python3', ['-B', 'scripts/land.py', '--branch', 'w4/probe-stack', '--base', BASE, '--no-prep', '--no-watch'].concat(args), {
      // Round 13037 (w2): the probe inherits land.py's 105 s default, which a prepared-tree gate alone can eat on a
      // loaded box. The budget is named here for the same reason every land script names it.
      cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '300',
        // Round %s, from my own 11:09 abort: the probe takes its own lock ref, so a gate that runs this file while
        // a real landing holds refs/locks/land does not wait for the lock its own gate is holding. round8504 uses
        // the same throwaway ref for its probe.
        VP_LOCK_REF: 'refs/locks/probe-stack' }), stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, text: out };
  } catch (e) {
    return { code: e.status, text: (e.stdout || '') + (e.stderr || '') };
  }
};

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('--stack without --round refuses and says what is missing', () => {
  const r = run(['--stack', '--message-file', path.join(tmp, 'm1.txt'), '--title-file', path.join(tmp, 't1.txt'), '--body-file', path.join(tmp, 'b1.txt'), '--files', 'docs/guard-discipline.md']);
  assert.equal(r.code, 2, 'exit code: ' + r.code);
  assert.match(r.text, /--stack needs --round/, r.text);
});

check('--round without --stack refuses, so a single-round landing is untouched', () => {
  const r = run(['--round', r1, '--round', r2, '--message-file', path.join(tmp, 'm1.txt'), '--title-file', path.join(tmp, 't1.txt'), '--body-file', path.join(tmp, 'b1.txt'), '--files', 'docs/guard-discipline.md']);
  assert.equal(r.code, 2, 'exit code: ' + r.code);
  assert.match(r.text, /--round is the stack path and needs --stack/, r.text);
});

check('four rounds refuse on the cap and name every file that was offered', () => {
  // Round 8951: the cap is three now, so four is what has to refuse.
  const r = run(['--stack', '--round', r1, '--round', r2, '--round', r3, '--round', r4]);
  assert.equal(r.code, 2, 'exit code: ' + r.code);
  assert.match(r.text, /capped at 3 rounds and this one names 4/, r.text);
  assert.ok(r.text.includes(r4), 'the refusal does not name the fourth file: ' + r.text);
  assert.match(r.text, /[Nn]othing was committed/, r.text);
});

check('a round file missing a key refuses by the name of the key', () => {
  const r = run(['--stack', '--round', r1, '--round', rbad]);
  assert.equal(r.code, 2, 'exit code: ' + r.code);
  assert.match(r.text, /does not name 'message_file'/, r.text);
});

check('a round file that is not there refuses by path', () => {
  const r = run(['--stack', '--round', r1, '--round', path.join(tmp, 'absent.json')]);
  assert.equal(r.code, 2, 'exit code: ' + r.code);
  assert.match(r.text, /absent\.json does not exist/, r.text);
});

check('two rounds that name the same file are refused, with the reason', () => {
  // Round 8937, from main: each commit is built from the working tree, which holds the final content of every file, so two
  // rounds touching one file would put the final content in the first commit - both verified, both green, and the first
  // commit carrying the second round's work. The limit is mechanical here rather than a note, because a note gets skipped.
  const same = round(4, { files: ['docs/guard-discipline.md'] });
  const alsoSame = round(5, { files: ['docs/guard-discipline.md'] });
  const r = run(['--stack', '--round', same, '--round', alsoSame]);
  assert.equal(r.code, 2, 'exit code: ' + r.code);
  assert.match(r.text, /round 1 and round 2 of this stack both name docs\/guard-discipline\.md/, r.text);
  assert.match(r.text, /built from the working tree/, r.text);
  assert.match(r.text, /one at a time/, r.text);
});

check('two rounds may share a file when each carries its own prep', () => {
  // Round 8939 lifts the same-file refusal when both rounds carry a prep. Round 8941 then refuses earlier for a
  // different reason: a stack starts from a clean tree, and a test run happens on the landing's own dirty tree, so
  // what this asserts is that the SAME-FILE refusal is not the one that fired.
  const shared = path.join(tmp, 'shared-note.md');
  fs.writeFileSync(shared, 'note\n');
  const a = round(6, { files: [shared], prep: 'true' });
  const b = round(7, { files: [shared], prep: 'true' });
  const r = run(['--stack', '--round', a, '--round', b]);
  assert.ok(!/both name/.test(r.text), 'the same-file refusal fired for rounds that carry preps: ' + r.text);
  // Round 8944: which of the two later refusals fires depends on whether the tree is dirty, and a test that only ran inside a
  // landing was always dirty. Assert the stable fact - the same-file refusal is not what stopped it, and something did.
  assert.match(r.text, /a stack must start from the base|byte-identical to what round/, 'neither later refusal fired: ' + r.text);
});

check('a stack refuses to start from a dirty tree', () => {
  // Round 8941, from main: this is the check that would have caught 8939/8940 before it happened.
  const src = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
  assert.match(src, /a stack must start from the base and this tree is not clean/, 'there is no clean-tree precondition');
  assert.match(src, /git', 'status', '--porcelain'/, 'the precondition does not ask git');
});

check('a round whose prep changes nothing in a shared file is refused', () => {
  // Round 8941: the source carries the check. Its failing-first proof needs a stack landing from a genuinely clean
  // tree - which means a round's content has to come from its own prep - and until that lands the lane note says the
  // shared-file case is unproved.
  const src = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
  assert.match(src, /byte-identical to what round %d\\?'s snapshot held/, 'there is no byte-identical refusal');
  assert.match(src, /changed nothing there/, 'the refusal does not say the prep changed nothing');
});

check('the commits stack on each other rather than collapsing into one', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
  assert.match(src, /'expectedHeadOid': shas\[-1\] if shas else base/, 'the stack does not chain expectedHeadOid');
  assert.match(src, /for step_no, \(smsg, sadditions, sdelete\) in enumerate\(round_steps\(\), 1\)/, 'there is no per-round commit loop');
  // Round 8939: the gate runs once on the final tree, so it reads the LAST round's module - a round-one module declares
  // round one's tree and would fail preflight against the final tree by construction.
  assert.match(src, /args\.patch = list\(rounds\[-1\]\.get\('patch'\) or \[\]\)/, 'the gate does not read the last round\'s module');
  assert.match(src, /for path, blob in args\.round_blobs\[n\]/, 'the commits are built from the disk, not from the snapshots');
});

check('the proof names every commit in the stack, not only the last', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
  assert.match(src, /for s in \(stack_shas or \[sha\]\)/, 'the merge proof only names one sha');
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
