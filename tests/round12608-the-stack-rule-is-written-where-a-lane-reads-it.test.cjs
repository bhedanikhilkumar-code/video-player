// Round 12608 (w21), tooling: the stack rule is written where a lane reads it, and the note and the code agree.
//
// Round 12607 changed what a stack's clean check counts as dirt. A rule that lives only inside a function is a rule the
// next lane learns by being refused at 3am, so the note is docs/lane-notes/w21.md - and a note that still promises an
// exemption the code has dropped is worse than no note, because it is believed. This keeps the two saying one thing:
// every directory the code refuses to call dirt is named in the note, and the refusal a lane actually reads names it
// too, so the sentence at the refusal and the page a lane opens agree.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const note = fs.readFileSync(path.join(root, 'docs', 'lane-notes', 'w21.md'), 'utf8');
const land = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

let bad = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + ' :: ' + e.message); } };

const constant = land.match(/^UNTRACKED_NEVER_A_ROUND\s*=\s*\(([^)]*)\)/m);
const named = constant ? (constant[1].match(/'([^']+)'/g) || []).map((s) => s.slice(1, -1)) : [];
const at = land.indexOf('a stack must start from the base and this tree is not clean');
const refusal = at < 0 ? '' : land.slice(at, at + 900);

check('the code names the directories it will not call dirt, and names node_modules', () => {
  assert.ok(constant, 'scripts/land.py has no UNTRACKED_NEVER_A_ROUND');
  assert.ok(named.includes('node_modules'), 'the constant does not name node_modules: ' + JSON.stringify(named));
});

check('the note names every directory the code exempts', () => {
  for (const dir of named) assert.ok(note.includes(dir), 'the note does not name ' + dir + ', which the code exempts');
});

check('the note names the rule the code applies, by its own name', () => {
  assert.match(note, /UNTRACKED_NEVER_A_ROUND/, 'the note does not name the constant a lane can grep for');
  assert.match(note, /git check-ignore/, 'the note does not say how the ignore rules are read');
  assert.match(note, /## .*12607/, 'the note has no section for the round that made the rule');
});

check('the refusal a lane reads names what is not counted, so the sentence stands on its own', () => {
  assert.ok(refusal.length > 200, 'the stack refusal was not found in scripts/land.py');
  assert.match(refusal, /node_modules/, 'the refusal does not name node_modules: ' + refusal.slice(0, 120));
  assert.match(refusal, /git itself ignores/, 'the refusal does not say that ignored paths are left to the ignore rules');
});

check('the note is a lane note, not a second copy of the code', () => {
  assert.ok(note.split('\n').length < 60, 'the note has grown into a page nobody reads: ' + note.split('\n').length + ' lines');
});

if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');


