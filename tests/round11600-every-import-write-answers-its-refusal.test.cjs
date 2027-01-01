// Round 11600: rounds 11283, 11290, 11296, 11301 and 11321 were all the same defect in the same place - an import write
// whose answer nobody read, so a refused write was counted nowhere and the line read the file as a match. Each was fixed
// one call at a time. This guard pins the rule for the whole function instead: every impSet3314 call in the app uses its
// answer, either negated (a refusal is handled) or as a condition (the count follows the write).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pageSource = require('./page-source.cjs');

const source = process.argv[2]
  ? fs.readFileSync(path.resolve(process.argv[2]), 'utf8')
  : pageSource();

// A refused write has to reach a named outcome, not merely a zeroed count: the settings line (prefOk7426) or one of the
// ledger counters the result line reads. Round 11301 exists because `if (rtn && !impSet3314(...)) rtn = 0;` negated the
// answer, zeroed the count and told nobody - so "negated" is not the rule.
const NAMED = ['prefOk7426', 'rawRefused11288', 'qmRefused11296', 'impSilent11301'];
const CALL = /impSet3314\(/g;
const lines = source.split('\n');
const unguarded = [];
let calls = 0;
lines.forEach((line, i) => {
  if (!line.includes('impSet3314(')) return;
  if (line.includes('function impSet3314(')) return;
  calls += (line.match(CALL) || []).length;
  if (!NAMED.some((t) => line.includes(t))) unguarded.push('line ' + (i + 1) + ': ' + line.trim().slice(0, 220));
});

assert.ok(calls >= 8, 'the scan found the import writes at all: ' + calls);
assert.deepEqual(unguarded, [],
  'every impSet3314 call sends a refusal to a named outcome (the settings line or a ledger counter); these do not:\n' + unguarded.join('\n'));
console.log('PASS all ' + calls + ' import writes answer their refusal');
