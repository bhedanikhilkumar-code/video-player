// Round 13733 (w4): a sample's verdicts are refused for a tree it did not run on.
//
// The sample runs on the tree the prep produced. If the base moves afterwards, the landing re-applies and re-gates - the gate, not
// the guards - so the commit can carry a tree no guard in the sample ever ran against, and nothing said so. 13097 and 13162 record
// the tree the sample ran on; this round reads that record against the tree about to be committed. This drives the refusal itself
// and then runs a real two-call landing in a fixture, because a new call in the commit path that cannot execute would abort every
// landing and a unit test would not see it.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const { fixtureRepo } = require(path.join(root, 'tests', 'fixture-repo.cjs'));

const probe = `
import contextlib, importlib.util, io, json, subprocess
root = ${JSON.stringify(root)}
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
r = {}
r['same'] = m.sample_tree_refusal(root, 'aaaa1111', 'aaaa1111', ['a', 'b'], False)
r['none'] = m.sample_tree_refusal(root, None, 'bbbb2222', ['a'], False)
r['moved'] = m.sample_tree_refusal(root, 'aaaa1111', 'bbbb2222', ['a', 'b', 'c'], False)
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    r['allowed'] = m.sample_tree_refusal(root, 'aaaa1111', 'bbbb2222', ['a', 'b'], True)
r['allowed_said'] = buf.getvalue().strip()
# The real thing: two trees this repository actually has, so the file list is real and the allowed line names it.
def tree(rev):
    return subprocess.run(['git', 'rev-parse', rev + '^{tree}'], cwd=root, stdout=subprocess.PIPE).stdout.decode().strip()
t_old, t_new = tree('HEAD~3'), tree('HEAD')
names = [x for x in subprocess.run(['git', 'diff', '--name-only', t_old, t_new], cwd=root,
                                   stdout=subprocess.PIPE).stdout.decode().splitlines() if x.strip()]
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    # Round 14134 (w4): the sample's file list is what the allowance is computed against, and this call left it None - so
    # the allowed path could never print and the guard read the refusal as a missing line. It names the sample's own file.
    r['realdiff'] = m.sample_tree_refusal(root, t_old, t_new, ['x'], True,
                                          files=['tests/round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs'])
r['realdiff_said'] = buf.getvalue().strip()
r['realnames'] = names
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (p.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 800));
const c = JSON.parse(line.slice(5));

assert.equal(c.same, null, 'a matching tree was refused: ' + c.same);
assert.equal(c.none, null, 'a landing with no sample was refused: ' + c.none);
assert.ok(c.moved && c.moved.length > 40, 'a moved tree was not refused');
assert.match(c.moved, /aaaa1111/);
assert.match(c.moved, /bbbb2222/);
assert.match(c.moved, /3 verdict\(s\)/, 'the refusal does not say how many verdicts are stale: ' + c.moved);
// Round 14134 (w4): this asked the refusal to name --allow-stale-sample. That flag is the way through no refusal here:
// where the allowance can be computed the landing is allowed and there is no sentence at all, and where it cannot - these
// hashes name no trees - the flag cannot help, which is what the refusal says in as many words.
assert.match(c.moved, /could not be computed here/, 'the refusal does not say why the allowance is not given: ' + c.moved);
assert.match(c.moved, /an unknown is not an allowance/, 'the refusal does not say an unknown is not an allowance: ' + c.moved);
// Round 14134 (w4): a flag is not an allowance for an unknown. With hashes that name no trees the file list cannot be
// computed, so the landing is refused even with --allow-stale-sample, and it says so and prints no allowance line.
assert.ok(c.allowed && /an unknown is not an allowance/.test(c.allowed),
  '--allow-stale-sample turned an unknown file list into an allowance: ' + c.allowed);
assert.equal(c.allowed_said, '', 'the refused path printed an allowance line: ' + c.allowed_said);
assert.ok(c.realnames.length > 0, 'the two trees used for the real-diff case are identical, so it proves nothing');
// Round 14134 (w4): "files differing between them" is the REFUSAL's phrasing; the allowed path says "the files that differ
// are ...". This asserts the line it actually prints.
assert.match(c.realdiff_said, /the files that differ are /, 'the allowed path names no files: ' + c.realdiff_said);
for (const n of c.realnames.slice(0, 3)) {
  assert.ok(c.realdiff_said.includes(n), 'the allowed path left out a file that differs (' + n + '): ' + c.realdiff_said);
}
// Round 14134 (w4): the allowed line says the file set is the lane's to vouch for in these words, not the older ones.
assert.match(c.realdiff_said, /no guard in the sample names any of them/,
  'the allowed path does not say whose assertion the file set is: ' + c.realdiff_said);

const fx = fixtureRepo();
try {
  fs.writeFileSync(path.join(fx.dir, 'probe-note.txt'), 'probe\n');
  fs.writeFileSync(path.join(fx.dir, 'tests', 'probe-pass.cjs'), "console.log('ok');\n");
  spawnSync('python3', ['scripts/mkpatch.py', 'scripts/patch-probe.py', fx.head, 'probe-note.txt', 'tests/probe-pass.cjs'], fx.options);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-samp-'));
  const msg = path.join(dir, 'm.txt'); fs.writeFileSync(msg, 'Round 99002 (w4): probe\n');
  const body = path.join(dir, 'b.txt'); fs.writeFileSync(body, 'probe body\n');
  const report = path.join(dir, 'r.json');
  const args = ['--lane', 'w4', '--branch', 'w4/round-99002', '--base', fx.head, '--message-file', msg,
                '--title-file', msg, '--body-file', body, '--files', 'probe-note.txt', 'tests/probe-pass.cjs', '--patch', 'scripts/patch-probe.py', '--test', 'tests/probe-pass.cjs', '--no-prep'];
  const g = fx.run(args.concat(['--gate-only', '--gate-report', report]));
  const gateOut = (g.stdout || '') + (g.stderr || '');
  assert.equal(g.status, 0, 'the gate call failed with the new check in place: ' + gateOut.slice(-500));
  const f = fx.run(args.concat(['--from-gate', report]));
  const finOut = (f.stdout || '') + (f.stderr || '');
  // The finish call runs the new check on its way to the commit. What it does after that depends on the fixture's ledger, which
  // this guard does not own - so the assertion is the one that matters for the wiring: the check executes and does not crash.
  assert.doesNotMatch(finOut, /Traceback/, 'the new check crashed in the commit path: ' + finOut.slice(-700));
  assert.match(finOut, /land: /, 'the finish call produced no output at all: ' + finOut.slice(-400));
  assert.ok(/LANDED commit=|rounds\/NUMBERS\.md|committed/.test(finOut),
    'the finish call did not reach the commit path: ' + finOut.slice(-500));
} finally {
  fx.cleanup();
}

console.log('PASS a moved tree is refused with its hashes and verdict count, a matching one and an allowed one pass, and the '
  + 'check executes in the commit path of a real two-call landing without crashing');
