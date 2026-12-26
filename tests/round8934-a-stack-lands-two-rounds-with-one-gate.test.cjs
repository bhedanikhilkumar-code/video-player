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
const r1 = round(1), r2 = round(2), r3 = round(3), r4 = round(4), r5 = round(5);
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

// Round 13044 (w4): the two checks below ask land.py's own functions rather than a landing run, so their verdict does
// not depend on a vault token, a git identity or where origin/main happens to be. Round 12829 moved the per-round bytes
// into round_steps_from and put the shared-file refusal in front of the others; both are still the same property.
const HARNESS = [
  "import base64, contextlib, importlib.util, io, json, os, sys, tempfile",
  "ROOT = sys.argv[1]",
  "spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))",
  "land = importlib.util.module_from_spec(spec)",
  "spec.loader.exec_module(land)",
  "tmp = tempfile.mkdtemp()",
  "shared = 'shared-note.md'",
  "open(os.path.join(tmp, shared), 'w').write('final\\n')",
  "def msg(n):",
  "    p = os.path.join(tmp, 'm%d.txt' % n)",
  "    open(p, 'w').write('Round 90%d: probe %d\\n' % (n, n))",
  "    return p",
  "rounds = [{'message_file': msg(1), 'files': [shared], 'delete': [], 'prep': 'true'},",
  "          {'message_file': msg(2), 'files': [shared], 'delete': [], 'prep': 'true'}]",
  "out = {}",
  "steps = land.round_steps_from(tmp, rounds, [[(shared, b'first\\n')], [(shared, b'second\\n')]])",
  "out['first'] = base64.b64decode(steps[0][1][0]['contents']).decode()",
  "out['second'] = base64.b64decode(steps[1][1][0]['contents']).decode()",
  "steps = land.round_steps_from(tmp, rounds, None)",
  "out['disk'] = base64.b64decode(steps[0][1][0]['contents']).decode()",
  "out['shared'] = land.shared_round_files(rounds)",
  "buf = io.StringIO()",
  "code = 0",
  "try:",
  "    with contextlib.redirect_stdout(buf):",
  "        land.check_round_blobs(rounds, None)",
  "except SystemExit as e:",
  "    code = e.code",
  "out['without'] = code",
  "out['withoutMessage'] = buf.getvalue().strip()",
  "code2 = 0",
  "try:",
  "    land.check_round_blobs(rounds, [[(shared, b'first\\n')], [(shared, b'second\\n')]])",
  "except SystemExit as e:",
  "    code2 = e.code",
  "out['with'] = 'ok' if code2 == 0 else 'exit %s' % code2",
  "out['different'] = land.shared_round_files([{'message_file': msg(3), 'files': ['a.md']}, {'message_file': msg(4), 'files': ['b.md']}])",
  "print(json.dumps(out))",
].join('\n');
let _behaviour = null;
const behaviour = () => {
  if (_behaviour) return _behaviour;
  const out = execFileSync('python3', ['-B', write('behaviour.py', HARNESS), root], { cwd: root, encoding: 'utf8' });
  _behaviour = JSON.parse(out.trim().split('\n').pop());
  return _behaviour;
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

check('five rounds refuse on the cap and name every file that was offered', () => {
  // Round __ROUND__ (w4): the cap is four now - eight executed guards a round is what makes a wider stack honest - so five is
  // what has to refuse. Four is a stack, not an error.
  const r = run(['--stack', '--round', r1, '--round', r2, '--round', r3, '--round', r4, '--round', r5]);
  assert.equal(r.code, 2, 'exit code: ' + r.code);
  assert.match(r.text, /capped at 4 rounds and this one names 5/, r.text);
  assert.ok(r.text.includes(r5), 'the refusal does not name the fifth file: ' + r.text);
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
  // Round 13044 (w4): this used to drive a whole landing and accept whichever refusal happened to fire - in a clean tree
  // none did, on a box without the vault token it died in claim_check first, and with a token the base-behind check fired.
  // The property is in two functions, so it is asked of them: shared_round_files names the file two rounds share, and
  // check_round_blobs refuses that stack only when the finish has no bytes to attribute.
  const b = behaviour();
  assert.deepEqual(b.shared, ['shared-note.md'], 'shared_round_files does not name the file two rounds share');
  assert.equal(b.with, 'ok', 'a stack whose rounds share a file was refused even though each round carries its own bytes');
  assert.equal(b.without, 2, 'a stack whose rounds share a file and has no bytes was not refused');
  assert.match(b.withoutMessage, /rounds of this stack name the same file \(shared-note\.md\)/, 'the refusal does not name the file: ' + b.withoutMessage);
  assert.deepEqual(b.different, [], 'two rounds on different files were called shared');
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
  // Round 13044 (w4): the line this used to grep for was an inline loop that round 12829 moved into round_steps_from,
  // where the snapshots arrive as a parameter. Ask the helper instead: a round whose file changed on disk after its prep
  // still commits the bytes its prep produced, and the disk is read only when there are no snapshots at all.
  const b = behaviour();
  assert.equal(b.first, 'first\n', 'the first commit did not carry its own snapshot: ' + JSON.stringify(b.first));
  assert.equal(b.second, 'second\n', 'the second commit did not carry its own snapshot: ' + JSON.stringify(b.second));
  assert.equal(b.disk, 'final\n', 'with no snapshots the helper does not read the disk');
});

check('the proof names every commit in the stack, not only the last', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/land.py'), 'utf8');
  assert.match(src, /for s in \(stack_shas or \[sha\]\)/, 'the merge proof only names one sha');
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
