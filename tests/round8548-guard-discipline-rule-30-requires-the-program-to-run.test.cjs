#!/usr/bin/env node
// Round 8548 (worker 4, from main): guard-discipline rule 30, in my own words, with the instance that produced it.
//
// Round 8547 put a new function at column zero in the middle of main(). main ended there, the rest of its body became
// unreachable inside the new function, and land.py ran, did nothing and exited 0 - while the round's own guard, which only
// called the new function, stayed green. The page gets the rule and the silent exit 0.
//
// The page's sections are not in numeric order (16 and 17 were appended above 10), so the numbering check here is on the SET:
// every number from 1 to 30 exactly once. A duplicate would make a rule number useless, which is rule 26's point.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');

// Round 8549: written against the highest rule on the page rather than against 30, so landing rule 31 does not mean editing
// the guard for rule 30. A gap or a duplicate is what makes a rule number useless, and neither depends on how many there are.
const numbers = [...page.matchAll(/^## (\d+)\./gm)].map((m) => Number(m[1]));
const unique = [...new Set(numbers)].sort((a, b) => a - b);
const highest = unique[unique.length - 1];
assert.ok(highest >= 30, 'the page still has rule 30 and every number below it: ' + highest);
assert.deepEqual(unique, Array.from({ length: highest }, (_, i) => i + 1),
  'the page has rules 1 to ' + highest + ' with no gap and no duplicate: ' + numbers.join(','));
assert.equal(numbers.length, unique.length, 'and each number is used once: ' + numbers.join(','));

const start = page.indexOf('## 30. ');
assert.ok(start > 0, 'rule 30 is on the page');
const next = page.indexOf('\n## ', start + 1);
const section = page.slice(start, next === -1 ? page.length : next);
assert.ok(section.length > 700, 'rule 30 says enough to be worth a number: ' + section.length + ' chars');

assert.match(section, /cannot see a program that stopped running/, 'the title states the general form');
assert.match(section, /column zero in the middle of `main\(\)`/, 'it names the change that produced it');
assert.match(section, /exited 0/, 'and quotes the silent exit 0 rather than summarising it');
assert.match(section, /printed nothing/, 'including the part nobody would believe: the silence was the only signal');
assert.match(section, /--base is required/, 'the whole-program behaviour it should require is spelled out');
assert.match(section, /drive the program once/, 'the rule itself is an instruction, not a story');
assert.match(section, /top-level shape/, 'and it says which kind of change makes the smoke run mandatory');

console.log('round8548: guard-discipline rule 30 says a guard that calls a function cannot see a program that stopped running, with the silent exit 0 quoted');
