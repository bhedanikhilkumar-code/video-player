// Round 13789 (w4): every round in a stack gets its own sample, and a guard that could not run is not one of them.
//
// From main, on tonight's numbers: a land.py round names 297 guards and the sample runs 24, so a two-round stack is 12 per round,
// four is 6, ten is 2.4 - which is why the cap has stayed at two. And 13332 failed three landings in a row for a box reason ("a
// module was not installed"), so a guard that could not run was being counted as a failure. This drives guards_naming() itself,
// with a fake runner, in three shapes: one round (unchanged), two rounds that both have guards, and a stack whose second round has
// none at all.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import contextlib, importlib.util, io, json, os, sys
os.environ['VP_CALL_BUDGET'] = '2400'   # the fit check is about a real call, not about this probe
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
r = {'has': hasattr(m, 'guards_naming') and hasattr(m, 'GUARDS_PER_ROUND')}
if not r['has']:
    print('PROBE' + json.dumps(r))
    raise SystemExit(0)
r['need'] = m.GUARDS_PER_ROUND
os.chdir(${JSON.stringify(root)})

class Run:
    returncode = 0

def fake(path):
    return Run()

def call(rounds):
    buf = io.StringIO()
    code = 0
    got = None
    with contextlib.redirect_stdout(buf):
        try:
            got = m.guards_naming('.', ['scripts/land.py'], runner=fake, rounds=rounds)
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else 1
    return {'code': code, 'said': buf.getvalue(), 'ran': list(got[0]) if got else []}

# 1. ONE ROUND: the shape every landing has today, and it must be unchanged - no per-round lines, no refusal.
r['single'] = call(None)
# 2. TWO ROUNDS, both naming the tool: each gets its own count, and neither is short.
r['two'] = call([{'files': ['scripts/land.py']}, {'files': ['scripts/land.py']}])
# 3. A STACK WHOSE SECOND ROUND HAS NO GUARD AT ALL: it cannot be sampled honestly, and it must say so before anything is committed.
r['short'] = call([{'files': ['scripts/land.py']}, {'files': ['docs/does-not-exist-anywhere.md']}])
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));
assert.equal(r.has, true, 'the landing has no per-round sample to drive');
assert.equal(r.need, 8, 'the per-round floor moved: ' + r.need);

// 1. A single round is exactly as it was.
assert.equal(r.single.code, 0, 'a single-round landing was refused by the per-round rule: ' + r.single.said.slice(-500));
assert.ok(!/of this stack ran/.test(r.single.said), 'a single-round landing printed per-round lines: ' + r.single.said.slice(-300));
assert.ok(r.single.ran.length > 0, 'a single-round landing ran no guards at all');

// 2. Two rounds that both name the tool: both counted, both above the floor.
assert.equal(r.two.code, 0, 'a two-round stack that can be sampled was refused: ' + r.two.said.slice(-600));
assert.match(r.two.said, /round 1 of this stack ran (\d+) guard\(s\) of its own \(8 needed\)/, 'round 1 was not counted: ' + r.two.said.slice(-600));
assert.match(r.two.said, /round 2 of this stack ran (\d+) guard\(s\) of its own \(8 needed\)/, 'round 2 was not counted: ' + r.two.said.slice(-600));
assert.ok(!/ran [0-7] guard\(s\) of its own/.test(r.two.said), 'a round of this stack fell under the floor and nothing was said: ' + r.two.said.slice(-600));

// 3. A round with no guard of its own stops the stack, and names it.
assert.equal(r.short.code, 4, 'a stack with an unsampled round was allowed to continue: ' + r.short.said.slice(-600));
assert.match(r.short.said, /cannot be sampled honestly/, 'the refusal does not say what is wrong: ' + r.short.said.slice(-600));
assert.match(r.short.said, /round 2 ran 0/, 'the refusal does not name the round that fell short: ' + r.short.said.slice(-600));

console.log('PASS a single round is unchanged, a stack counts each round separately, and a round with no guard of its own stops the stack');
