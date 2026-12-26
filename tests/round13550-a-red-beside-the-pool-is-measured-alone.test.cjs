// Round 13550 (w4): a PIN, not a repair. This behaviour already holds, and this guard is what would notice if it stopped.
//
// Two claims, both already true in scripts/land.py, neither of them pinned until now:
//   1. A guard that fails BESIDE the pool is given a second run, and then a run alone, on the base before it can be called
//      "inherited". A guard that passes on either of those is this landing's red and refuses. The case that would break it is a
//      base pass that classifies a guard red from its first, pooled run - which is what w6's 13543 was suspected of, and was not.
//   2. A base that cannot be measured at all is NOT a waiver: the base worktree failing to appear raises its own refusal, and a
//      guard killed at its budget on the base stops the landing instead of being named as a hole and carried past.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

// A real git repo with two commits, so the base worktree can be made and a guard can be read at both.
const tmp = '/tmp/vp-unmeasured-' + process.pid;
fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
const git = (...args) => execFileSync('git', args, { cwd: tmp, encoding: 'utf8' }).trim();
git('init', '-q');
git('config', 'user.email', 'guard@example.invalid');
git('config', 'user.name', 'guard');
fs.writeFileSync(path.join(tmp, 'tests', 'round1-pooled.test.cjs'), '// the guard under test\n');
fs.writeFileSync(path.join(tmp, 'tests', 'round2-red.test.cjs'), '// always red\n');
git('add', '-A');
git('commit', '-qm', 'the base');
const base = git('rev-parse', 'HEAD');

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

seen = {}
class R:
    def __init__(self, code): self.returncode = code

def runner(path):
    name = path.rsplit('/', 1)[-1]
    seen[name] = seen.get(name, 0) + 1
    # the pooled guard: red on its first run, green on the second - so it is NOT red on the base
    if name == 'round1-pooled.test.cjs':
        return R(1 if seen[name] == 1 else 0)
    return R(1)

red, unmeasured, killed = m.guards_failing_on_base(${JSON.stringify(tmp)}, ${JSON.stringify(base)},
    ['tests/round1-pooled.test.cjs', 'tests/round2-red.test.cjs'], runner=runner, wall=30)
print('RESULT ' + json.dumps({'red': sorted(red), 'unmeasured': sorted(unmeasured), 'killed': sorted(killed), 'seen': seen}))

# and the case where the base cannot be made at all
try:
    m.guards_failing_on_base(${JSON.stringify(tmp)}, 'no-such-commit-000000', ['tests/round1-pooled.test.cjs'], runner=runner, wall=5)
    raised = 'nothing'
except m.BaseTreeUnavailable as e:
    raised = 'BaseTreeUnavailable: ' + str(e)[:80]
except Exception as e:
    raised = type(e).__name__ + ': ' + str(e)[:80]
print('RAISED ' + json.dumps(raised))
`;
const out = spawnSync('python3', ['-c', probe], { encoding: 'utf8', timeout: 120000, cwd: root });
const text = (out.stdout || '') + (out.stderr || '');
const pick = (tag) => ((out.stdout || '').split('\n').filter((l) => l.startsWith(tag + ' ')).pop() || tag + ' null').slice(tag.length + 1);
const result = JSON.parse(pick('RESULT'));
const raised = JSON.parse(pick('RAISED'));

const rows = [];
try {
  // 1. The pooled red that passes alone is NOT red on the base, so it is this landing's red.
  assert.equal(result.seen['round1-pooled.test.cjs'], 2,
    'the guard that failed beside the pool was run again, alone, before it was classified: ' + JSON.stringify(result.seen));
  assert.ok(!result.red.includes('tests/round1-pooled.test.cjs'),
    'and it is not called red on the base, so it is caused here and refuses: ' + JSON.stringify(result));
  rows.push('red beside the pool, green alone on the base: caused, not inherited');

  // 2. The guard that is red both times IS red on the base - the measurement still waives a real inherited red.
  assert.ok(result.red.includes('tests/round2-red.test.cjs'),
    'a guard red on both runs is red on the base and is inherited: ' + JSON.stringify(result));
  rows.push('red on both runs at the base: inherited, as before');

  // 3. A base that cannot be made raises, so the landing refuses with its own reason instead of waiving every failure.
  assert.match(raised, /^BaseTreeUnavailable/, 'a base that cannot be made raises its own refusal: ' + JSON.stringify(raised));
  const src = fs.readFileSync(land, 'utf8');
  assert.match(src, /except BaseTreeUnavailable as _why:\s*\n\s*stop\(5,/,
    'and the landing stops on it rather than reporting the weaker inherited line');
  assert.match(src, /killed_sentence\(_holes, args\.base\) \+ ' Nothing was committed/,
    'and a guard killed at its budget on the base stops the landing instead of being carried past');
  rows.push('a base that cannot be measured: its own refusal, and the landing stops');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('PASS a red beside the pool is measured alone on the base, and an unmeasured base refuses');
for (const row of rows) console.log('  ' + row);
