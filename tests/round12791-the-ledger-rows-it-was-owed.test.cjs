// Round N (worker 19): the ledger carries a row for the three rounds it was owed, no row for the phantom 99103, and every other
// line in it is still a four-cell row.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ledger = fs.readFileSync(path.join(__dirname, '..', 'rounds', 'NUMBERS.md'), 'utf8');
const rows = ledger.split('\n').filter((l) => l.startsWith('|'));
const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());

const owed = { 10037: 'worker 8', 12663: 'worker 8', 12672: 'worker 8' };
for (const [num, lane] of Object.entries(owed)) {
  const mine = rows.filter((l) => cells(l)[0] === num);
  assert.equal(mine.length, 1, 'exactly one row for ' + num + ', found ' + mine.length);
  const c = cells(mine[0]);
  assert.equal(c[1], lane, 'the lane for ' + num + ' is the one the subject named: ' + c[1]);
  assert.equal(c[2], '2026-12-19', 'the date for ' + num + ' is the day it landed: ' + c[2]);
  assert.ok(c[3] && c[3].length > 10, 'the subject for ' + num + ' is the one it landed under: ' + c[3]);
}

assert.equal(rows.filter((l) => cells(l)[0] === '99103').length, 0, 'the ledger carries no row for 99103');

for (const l of rows) {
  const c = cells(l);
  assert.equal(c.length, 4, 'a ledger row has four cells: ' + JSON.stringify(l).slice(0, 120));
  if (!/^\d{4,6}$/.test(c[0])) continue;
  assert.ok(c[1].length > 0, 'the lane is named: ' + JSON.stringify(l).slice(0, 80));
  assert.match(c[2], /^\d{4}-\d{2}-\d{2}$/, 'the date is a date: ' + c[2]);
}
console.log('PASS three ledger rows written, 99103 gone, every other row intact');
