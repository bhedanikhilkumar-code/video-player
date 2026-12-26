#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 13907 (w4), docs: the stack recipe quotes the code, and the code's own help line agrees with it.
//
// A recipe that drifts from the code is worse than no recipe, because it is read as instructions. So this reads docs/landing-recipe.md
// and scripts/land.py together: every number the recipe tells a lane to size a stack with must be the number the code uses, the round
// file it shows must name the keys --round reads, and the --stack help must not claim a cap the code does not enforce.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const doc = fs.readFileSync(path.join(ROOT, 'docs', 'landing-recipe.md'), 'utf8');
const land = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
const num = (name, fallback) => {
  const m = land.match(new RegExp('^' + name + '\\s*=\\s*(?:int\\(os\\.environ\\.get\\([^,]+,\\s*[\'"])(\\d+)', 'm'));
  return m ? m[1] : fallback;
};
const GUARD_SAMPLE = num('GUARD_SAMPLE', '24');
const PER_ROUND = num('GUARDS_PER_ROUND', '8');
const JOBS = num('GUARD_JOBS_MAX', '6');
const STACK_MAX = num('STACK_MAX', '4');
const section = doc.slice(doc.indexOf('### The round file, and the numbers that decide how many fit'));

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the recipe exists and shows a round file', () => {
  assert.ok(section.length > 200, 'docs/landing-recipe.md has no stack-recipe section');
  for (const key of ['message_file', 'title_file', 'body_file', 'files', 'delete', 'patch', 'test', 'prep']) {
    assert.ok(section.includes('"' + key + '"'), 'the example round file does not name "' + key + '"');
  }
});

check('every number it quotes is the number the code uses', () => {
  assert.ok(section.includes('GUARD_SAMPLE') && section.includes('= ' + GUARD_SAMPLE), 'the recipe does not quote GUARD_SAMPLE as ' + GUARD_SAMPLE);
  assert.ok(section.includes('GUARDS_PER_ROUND') && section.includes('= ' + PER_ROUND), 'the recipe does not quote GUARDS_PER_ROUND as ' + PER_ROUND);
  assert.ok(section.includes('GUARD_JOBS_MAX') && section.includes('= ' + JOBS), 'the recipe does not quote GUARD_JOBS_MAX as ' + JOBS);
  assert.ok(new RegExp('up to ' + STACK_MAX + '\\b').test(section), 'the recipe does not say the stack takes up to ' + STACK_MAX + ' rounds');
});

check('the --stack help names the cap the code enforces', () => {
  assert.ok(/capped at STACK_MAX rounds/.test(land), 'the --stack help still claims a cap the code does not enforce');
  assert.ok(!/capped at three rounds/.test(land), 'the --stack help still says three rounds');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
