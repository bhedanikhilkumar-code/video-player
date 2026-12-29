#!/usr/bin/env node
// Round 13815 (w4): the guard lessons and the app-stack discipline are where a lane reads them, and the claims they make are
// the ones land.py enforces.
//
// GUARD-BUDGET: 10
// Text checks over the two documents, plus a check that each claim the recipe makes about the stack path is a refusal land.py
// really has. A doc that describes machinery that is not there is worse than no doc, so the sentences are tied to the code.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// The tree this guard measures is the tree it lives in, unless one is named (see 13809's abort at 05:16).
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const gd = fs.readFileSync(path.join(ROOT, 'docs', 'guard-discipline.md'), 'utf8');
const lr = fs.readFileSync(path.join(ROOT, 'docs', 'landing-recipe.md'), 'utf8');
const land = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the three guard lessons are numbered sections a lane can cite', () => {
  assert.match(gd, /^## 73\. A guard that measures nothing looks green$/m, 'the measurement floor is not written down');
  assert.match(gd, /^## 74\. A red is not evidence until the tree measured is the tree you meant$/m, 'the tree-identity lesson is not written down');
  assert.match(gd, /^## 75\. Before trusting a silence, prove the thing was on screen, focusable and in the accessibility tree$/m, 'the silence lesson is not written down');
});

check('the write-up names the covered surface and both of its patterns', () => {
  for (const s of ['#vpToast', 'role="status"', 'role="alert"', '#volHud', '#dlStatus', '#linkError']) {
    assert.ok(gd.includes(s), 'the covered-surface paragraph does not name ' + s);
  }
  assert.match(gd, /announcement surface of the player is covered/, 'the covered-surface sentence is missing');
});

check('the app-stack discipline is in the recipe, where a lane reads the prep rules', () => {
  assert.match(lr, /^## 9\. How a lane turns four proved rounds into one stack$/m, 'the stack section is not in the recipe');
  for (const s of ['prep-tree.sh', 'vp_prep_begin', 'app-N.*.js', '--round N', 'rounds/NUMBERS.md']) {
    assert.ok(lr.includes(s), 'the stack section does not name ' + s);
  }
});

check('every claim the recipe makes about the stack path is a refusal land.py really has', () => {
  assert.match(land, /has a prep that resets the tree/, 'the recipe describes a reset refusal land.py does not have');
  assert.match(land, /both name %s, and %s carries no prep/, 'the recipe describes a same-file rule land.py does not have');
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts', 'prep-tree.sh')), 'the recipe names scripts/prep-tree.sh, which is not in this tree');
  // The cap is a default the box can override, so the claim to check is the default the recipe was written against.
  const m = land.match(/STACK_MAX\s*=\s*int\(os\.environ\.get\('VP_STACK_MAX',\s*'(\d+)'\)\)/);
  assert.ok(m, 'land.py no longer declares STACK_MAX with a default');
  assert.equal(m[1], '4', 'the recipe says four rounds and land.py caps the stack at ' + m[1] + ' by default');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
