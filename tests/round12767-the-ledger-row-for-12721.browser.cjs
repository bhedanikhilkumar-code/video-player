// The ledger carries the row for round 12721, and a row for the round that writes it.
//
// 12721 landed as merge ccd7d79c with no row: its message file's first line was the sentence the round fixed instead of
// "Round 12721: ...", so land.py had no number to record. A row is the only thing that says a number was used, and a
// number with no row is how a lane's next number gets picked twice.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('./round538-harness.cjs');

test(async () => {
  const ledger = fs.readFileSync(path.join(__dirname, '..', 'rounds', 'NUMBERS.md'), 'utf8');
  const rows = ledger.split('\n').filter((l) => l.startsWith('|')).map((l) => l.split('|').map((s) => s.trim()));
  const forNumber = (n) => rows.filter((r) => r[1] === String(n));

  // The file opens with its own header and a separator row; every other row is a round, and a row that is neither a round
  // nor one of those two is a line nobody can read a number out of.
  const numeric = rows.filter((r) => /^\d+$/.test(r[1]));
  const stray = rows.filter((r) => !/^\d+$/.test(r[1]) && !/^(number|---)$/.test(r[1]));
  assert.equal(stray.length, 0, 'every row is either the table header or a round: ' + JSON.stringify(stray.slice(0, 3)));
  const bad = numeric.filter((r) => r.length !== 6 || !r[2] || !/^\d{4}-\d{2}-\d{2}$/.test(r[3]));
  assert.equal(bad.length, 0, 'every round row is a four-cell line with a number, a lane and a date: ' + JSON.stringify(bad.slice(0, 3)));
  assert.ok(numeric.length > 200, 'and the file still holds the rounds it held: ' + numeric.length + ' row(s)');

  const mine = forNumber(12721);
  assert.equal(mine.length, 1, 'round 12721 has exactly one row: ' + JSON.stringify(mine));
  assert.equal(mine[0][2], 'w2', 'and it is recorded against the lane that landed it: ' + JSON.stringify(mine[0]));
  assert.equal(mine[0][3], '2026-12-19', 'on the day it landed: ' + JSON.stringify(mine[0]));
  assert.match(mine[0][4], /web page/i, 'with the subject it actually landed under: ' + JSON.stringify(mine[0]));

  const own = forNumber(12767);
  assert.equal(own.length, 1, 'and this round has its own row, written by the landing before the gate: ' + JSON.stringify(own));

  console.log('PASS the ledger carries the row for 12721 and a row for this round');
});
