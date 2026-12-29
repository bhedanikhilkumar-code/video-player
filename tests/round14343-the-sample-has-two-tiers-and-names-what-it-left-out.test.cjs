// Round w13: an app landing runs the guards it ships, the rest while they fit, and it names the ones it left out.
//
// w19's landing ran 38 guards at "up to 1260 s" because every app round touches app-1's bundle and dozens of guards name
// it, so the landing took twenty minutes. The subset removed the rotation and kept the flood. The sample has two tiers
// now: a guard whose own file is in this landing's files always runs, the others run while their declared budgets fit,
// and the ones that do not fit are printed by name so the sweep owns them.
//
// This asserts the trimming decision itself, not a sentence about it: with a budget that fits two of five guards, the
// landing's own guard survives and the other four are named.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
def g(rel, secs):
    return ('/x/' + rel, rel, '// GUARD-BUDGET: %d\\n' % secs)
dchosen = [g('tests/round1-own.test.cjs', 5)]
chosen = [g('tests/round1-own.test.cjs', 5), g('tests/a.test.cjs', 20), g('tests/b.test.cjs', 20),
          g('tests/c.test.cjs', 20), g('tests/d.test.cjs', 20)]
kept, dropped, spent = m.trim_second_tier(dchosen, chosen, {'tests/round1-own.test.cjs'}, 50, 120)
print(json.dumps({'kept': [k[1] for k in kept], 'dropped': [d[0] for d in dropped]}))
print(m.not_run_sentence(dropped))
`;

const r = spawnSync('python3', ['-c', probe], { cwd: ROOT, encoding: 'utf8' });
const out = (r.stdout || '') + (r.stderr || '');
assert.strictEqual(r.status, 0, 'the probe ran: ' + out.slice(-400));
const line = (r.stdout || '').trim().split('\n')[0];
const got = JSON.parse(line);

assert.ok(got.kept.includes('tests/round1-own.test.cjs'),
  'the guard this landing ships always runs, even when the budget would not reach it: ' + line);
assert.ok(got.kept.length < 5, 'the guards that only name a touched file do not all run when they do not fit: ' + line);
assert.ok(got.dropped.length > 0, 'something was left out, so the record can name it: ' + line);
assert.match(r.stdout || '', /not run here, the sweep owns them: tests\//,
  'the ones left out are named for the sweep:\n' + out);

console.log('PASS a landing runs the guards it ships, the rest while they fit, and names the ones it left out');
