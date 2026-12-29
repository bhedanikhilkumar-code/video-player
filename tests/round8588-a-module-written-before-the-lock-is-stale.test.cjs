// Round 8588 (worker 4), from w2 through three refusals in one round. index.html moves every time another lane relinks a bundle, so a
// WHOLEFILE_n pair computed before the lock is stale by the time the gate reads it: the gate falls back to the line check and refuses
// with "a removed line is not authored by any patch script", naming the script tag that used to be there. The module was true when it
// was written; the tree moved under it.
//
// Presence check over the page, and it is the weakest kind: a document cannot be tested behaviourally. What it pins is that the rule is
// beside the base-hash rule it qualifies, with the refusal a lane will actually read.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const page = fs.readFileSync(path.join(__dirname, '..', 'docs', 'guard-discipline.md'), 'utf8');

assert.match(page, /A module written before the lock is a module about a tree that no longer exists/,
  'the page says the module goes stale');
assert.match(page, /WHOLEFILE_n` pair computed before the lock is already stale by the time the gate reads it/,
  'with the mechanism: the pair is stale before the gate sees it');
assert.match(page, /a removed line is not authored by any patch script/, 'and the refusal a lane will meet');
assert.match(page, /writes the patch module itself, inside the lock, from the hashes of the base it reset to and the tree it produced/,
  'and the fix, in the place the work happens');

// Beside the base-hash rule it qualifies, not at the end of the file with no neighbour.
const baseHash = page.indexOf('The base hashes');
const moduleAge = page.indexOf('A module written before the lock');
assert.ok(baseHash > -1 && moduleAge > baseHash, 'the module-age rule follows the base-hash rule');
assert.ok(moduleAge - baseHash < 900, 'and sits beside it: ' + (moduleAge - baseHash) + ' characters apart');

console.log('round8588: the page says a module written before the lock describes a tree that has moved');
