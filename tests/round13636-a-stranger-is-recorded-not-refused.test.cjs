// Round 13636 (w4): a guard nobody touched is not evidence about this round, a guard that cannot be measured is recorded
// rather than refused, and the sentence says which budget was applied and whether the guard declared it.
//
// The data is a frozen capture of a real base pass - four lines this lane's own landings printed on 2026-12-23, with the guards
// they name and whether each declares a budget. Frozen so it does not depend on any of those guards still being over their
// declaration next week.
//
// w11's 13488 refused three times on guards its change does not touch; w15's round439 failed a real assertion at 21 s with no
// declaration and was reported as "killed at the budget they declare for themselves" - which cannot be true of a guard with no
// declaration. The capture carries that case: round619-discovery.browser.cjs and round666-visual.browser.cjs were killed at the
// base and declare nothing.
//
// This drives the decision the refusal uses - named_holes, killed_sentence, budget_basis and record_killed - on that captured
// output. It is not a whole landing: a base must be origin/main or ahead of it, so a synthetic hanging guard cannot be staged at
// a base. The round body says that plainly rather than implying more.
// The case that must ACCEPT is the stranger: named, recorded, and NOT refused.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const capture = path.join(__dirname, 'fixtures', 'unmeasured-base-pass.json');
const base = JSON.parse(fs.readFileSync(capture, 'utf8'));

const killed = Object.keys(base.guards).filter((g) => base.guards[g].shape === 'killed');
const reds = Object.keys(base.guards).filter((g) => base.guards[g].shape === 'red-on-base');
assert.ok(killed.length >= 2, 'the capture lost its killed guards: ' + JSON.stringify(Object.keys(base.guards)));
assert.ok(reds.length >= 1, 'the capture lost its red-on-base guards');
assert.equal(killed.filter((g) => reds.includes(g)).length, 0,
  'a guard is captured as both killed and red, which is the ambiguity the rule exists to remove');

const named = killed[0];
const strangers = killed.slice(1);

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out = {'has': {k: hasattr(m, k) for k in ('named_holes', 'record_killed', 'budget_basis')}}
if all(out['has'].values()):
    holes = ${JSON.stringify(killed)}
    named, strangers = m.named_holes(holes, ['tests/' + ${JSON.stringify(named)}])
    out['named'] = named
    out['strangers'] = strangers
    out['sentence'] = m.killed_sentence(${JSON.stringify(strangers)}, 'abcdef12', root=${JSON.stringify(root)})
    out['record'] = m.record_killed(${JSON.stringify(strangers)}, 'abcdef12')
    out['basis'] = {g: m.budget_basis(g, ${JSON.stringify(root)}) for g in ${JSON.stringify(killed)}}
print('PROBE' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const out = (run.stdout || '') + (run.stderr || '');
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + out.slice(0, 900));
const res = JSON.parse(line.slice(5));

assert.deepEqual(res.has, { named_holes: true, record_killed: true, budget_basis: true },
  'the split, the record or the budget basis is missing: ' + JSON.stringify(res.has));
assert.deepEqual(res.named, [named],
  'the guard the round actually touched must stay evidence about it: ' + JSON.stringify(res.named));
assert.deepEqual(res.strangers.slice().sort(), strangers.slice().sort(),
  'the guards the round did not touch must be the strangers: ' + JSON.stringify(res.strangers));

const capturedBasis = killed.map((g) => res.basis[g]);
assert.ok(capturedBasis.includes('default'),
  'the captured guards declare no budget, so the basis must read default: ' + JSON.stringify(res.basis));
assert.match(res.sentence, /declare none/i,
  'the sentence still implies every killed guard declared a budget: ' + res.sentence);
assert.match(res.sentence, /default/i,
  'the sentence does not say the default was what they were measured against: ' + res.sentence);

assert.ok(res.record, 'no record was written for the guards nobody could measure');
const recorded = fs.readFileSync(res.record, 'utf8');
for (const g of strangers) {
  assert.ok(recorded.includes(g), 'the record does not name ' + g + ': ' + recorded.slice(0, 400));
}

console.log('PASS a stranger is named and recorded rather than refused, and the sentence says which budget was applied');
