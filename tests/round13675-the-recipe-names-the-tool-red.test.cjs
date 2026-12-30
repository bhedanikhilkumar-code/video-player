// Round 13675 (w4): the recipe carries the rule a red guard on the tool cost fifty minutes of, and row 13662 names its round.
//
// Round 13656 added 43 lines after main() in scripts/land.py and broke a 40-line bound in reexec_target_ok(). From that moment
// every lane printed "origin/main's land.py does not run to the end of its own file" and ran a local copy, and round 8545 - the
// guard that exists to notice exactly that - went red saying so. It stayed red for about fifty minutes and was read as the box.
//
// This asserts the state on disk: the recipe carries that rule in its instruments section, and row 13662 names its own subject
// while its neighbour keeps its own. The recipe check looks for the facts that must be there (the guard's name, the bound, the
// number of minutes) rather than an exact sentence, because a rule keyed to wording goes red the first time somebody improves it.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const recipe = fs.readFileSync(path.join(root, 'docs', 'landing-recipe.md'), 'utf8');
const ledger = fs.readFileSync(path.join(root, 'rounds', 'NUMBERS.md'), 'utf8');
const rowFor = (n) => {
  const rows = ledger.split('\n').filter((l) => l.startsWith('| ' + n + ' |'));
  assert.equal(rows.length, 1, 'the ledger has ' + rows.length + ' rows for ' + n + ', not one');
  return rows[0];
};

// 1. The rule is in the instruments section, with the facts that make it actionable.
const start = recipe.indexOf('## The instruments');
assert.ok(start >= 0, 'the recipe has no instruments section');
const section = recipe.slice(start, recipe.indexOf('\n## ', start + 5) > 0 ? recipe.indexOf('\n## ', start + 5) : undefined);
assert.match(section, /red guard about the tool itself/i,
  'the instruments section does not carry the tool-red rule: ' + section.slice(0, 300));
assert.match(section, /8545/, 'the rule does not name the guard that was red');
assert.match(section, /fifty\s+minutes|50 minutes/, 'the rule does not say how long the red sat there');
assert.match(section, /land\.py/, 'the rule does not say what the red was about');

// 2. Row 13662 names its own subject, and its neighbour was not touched.
const row = rowFor(13662);
assert.match(row, /13653 row is corrected by declaration/, 'row 13662 does not name its own subject: ' + row);
assert.doesNotMatch(row, /the ledger row for 13653 names its own round/,
  'row 13662 still carries 13661\'s subject: ' + row);
const prev = rowFor(13661);
assert.match(prev, /the ledger row for 13653 names its own round/, 'row 13661 lost its subject to the correction: ' + prev);

// 3. The ledger is still a table: every numbered row keeps its five separators.
for (const r of ledger.split('\n').filter((l) => /^\| \d+ \|/.test(l))) {
  assert.equal((r.match(/\|/g) || []).length, 5, 'a ledger row is not four cells: ' + r);
}

console.log('PASS the recipe carries the tool-red rule with its facts, row 13662 names its own round, and the ledger is intact');
