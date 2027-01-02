#!/usr/bin/env node
// Round 8542 (worker 4). Fourteen guards take 18 to 25 seconds each, measured one at a time at jobs 1, and every one of them
// is work rather than setup: they build a BigInt oracle over the atom graph or scan every Hall-obstruction case the fixture
// can build. So the consolidation idea - one decode, many assertions - would not make them cheaper, and the sweep reported
// them as "slow" against a five second default on every run, which is noise that hides a newly slow guard.
//
// They declare their own budget instead, with the measured number and the reason, which is what the declaration is for.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

const family = fs.readdirSync(path.join(root, 'tests'))
  .filter((n) => /^round\d+-(atom|hall)/.test(n) && n.endsWith('.test.cjs'));

assert.ok(family.length >= 10, 'the slow families are still there: ' + family.length);

let declared = 0;
for (const name of family) {
  const src = fs.readFileSync(path.join(root, 'tests', name), 'utf8');
  const head = src.slice(0, 2000);
  if (head.indexOf('GUARD-BUDGET') < 0) continue;
  declared++;
  assert.match(head, /GUARD-BUDGET: 40 s/, name + ' declares its own budget');
  assert.match(head, /measured alone at jobs 1/, name + ' carries the provenance of the number');
  assert.match(head, /cost is the work/, name + ' says why it cannot be hoisted or consolidated');
  assert.equal(py('land.guard_budget(' + JSON.stringify(src) + ')'), 40.0, name + ' reads back as forty seconds');
}
assert.ok(declared >= 10, 'most of the family declares a budget: ' + declared + ' of ' + family.length);

assert.equal(py('land.guard_budget("// no budget here\\n")'), 30.0, 'a guard with no declaration keeps the default');

console.log('round8542: ' + declared + ' slow family guards declare their measured cost, and the gate reads it');
