#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 17075 (w4): a ledger refresh does not read this landing's own rows as lost, and still refuses a row main carries.
//
// w3's four-commit stack died with "would drop the row(s) 17055 that the text derived before the gate already had": every round of a
// stack records its own row, and the refresh derives for the landing's number alone. The question is not whether the fresh text has
// every row - it is whether a row MAIN carries has gone missing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

const filter = (name) => src.split('\n').find((l) => l.includes(name + ' = [_n for _n in _lost if not'));
assert.ok(filter('_lost'), 'the merge-time refresh no longer asks which rows are really lost');
assert.ok(src.includes('_ledger_lost = [_n for _n in _ledger_lost if not'),
  'the refresh before the commit no longer asks which rows are really lost');
for (const marker of ['stack_row_numbers(args.rounds', 'ledger_numbers_at(root, \'origin/main\')']) {
  const hits = src.split('\n').filter((l) => l.includes(marker)).length;
  assert.ok(hits >= 2, 'the refresh does not ask ' + marker + ' at both places that refresh (found ' + hits + ')');
}
assert.match(src, /_on_main_m = \{str\(_n\) for _n in ledger_numbers_at\(root, 'origin\/main'\)\}/,
  'the merge-time refresh does not check main, so a row main carries can still be dropped');
assert.match(src, /if _ledger_lost:\s*\n\s*stop\(6,/, 'the refusal before the commit is gone, so a real loss would merge');
assert.match(src, /if _lost:\s*\n\s*stop\(6,/, 'the refusal at merge time is gone, so a real loss would merge');

console.log('PASS a refresh keeps the rows this landing writes and still refuses a row main carries');
