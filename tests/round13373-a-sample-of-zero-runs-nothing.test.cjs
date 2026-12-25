// Round 13373 (w11): VP_GUARD_SAMPLE is a cap, and a cap of zero has to mean no guards sampled. It meant the opposite:
// with limit 0 the split floored name_room at 1, rot_room went to -1, and ordered[:-1] is every candidate but the last -
// so a lane that set 0 meaning "run none" got 41 guards and 1310 s of declared budgets, and the finish refused.
// Measured on the base (bbf56100): sample_guards with VP_GUARD_SAMPLE=0 chose 29 of 30 candidates; with the clamp it
// chooses none. One is still one (the guard whose name mentions the touched file), and the default 24 still fills 24.
// Three assertions, no browser.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');

const SNIPPET = `
import json, sys
sys.path.insert(0, 'scripts')
import land
cands = [('/x/g%d.test.cjs' % i, 'tests/g%d.test.cjs' % i, '') for i in range(29)]
cands.append(('/x/round1-page-source-guard.test.cjs', 'tests/round1-page-source-guard.test.cjs', ''))
chosen, matched, sampled, left = land.sample_guards(cands, ['tests/page-source.cjs'])
print(json.dumps({'chosen': [c[1] for c in chosen], 'left': left, 'total': len(cands)}))
`;

function run(env) {
  const child = Object.assign({}, process.env, env);
  for (const k of Object.keys(env)) if (env[k] === null) delete child[k];
  const out = execFileSync('python3', ['-c', SNIPPET], {
    cwd: ROOT,
    env: child,
    encoding: 'utf8',
  });
  return JSON.parse(out.trim().split('\n').pop());
}

// 1. A cap of zero samples nothing, and leaves every candidate to the sweep.
const zero = run({ VP_GUARD_SAMPLE: '0' });
assert.deepEqual(zero.chosen, [],
  'VP_GUARD_SAMPLE=0 must sample no node guards - it chose ' + zero.chosen.length + ' of ' + zero.total);
assert.equal(zero.left.length, zero.total, 'every candidate is reported as left, not quietly dropped');

// 2. A cap of one is exactly one, and it is the guard whose name mentions the touched file.
const one = run({ VP_GUARD_SAMPLE: '1' });
assert.deepEqual(one.chosen, ['tests/round1-page-source-guard.test.cjs'],
  'a cap of one gives the guard that names the touched file: ' + JSON.stringify(one.chosen));

// 3. The default is still the default: 24 of 30.
const def = run({ VP_GUARD_SAMPLE: null });
assert.equal(def.chosen.length, 24, 'the default cap still samples 24: ' + def.chosen.length);

console.log('round13373: a cap of zero samples nothing, a cap of one is one, the default is still 24');
