// Round 14403 (tooling, w3-storage): a declared budget is at most eight times what the guard measured in the pool.
//
// land.py keeps the guards that DRIVE a touched file whatever they declare, and prices the sample at the declared number.
// Ten guards declaring 20-120 s while finishing in 68 ms to 18 s read as 420 s, and a round that would have fitted its
// call refused with "this round's own sample does not fit this call". docs/guard-costs.json is the pool measurement; this
// holds every declared budget to eight times it, with a five second floor because a node guard pays its own startup before
// it has checked anything. A guard the record has never measured is not judged here - that is what the sweep is for.
//
// Round 15293 (w22), from main: the factor was four, and round 14803 raised a budget to 85 s on a real pool measurement -
// 16 s alone, 53 s three-way, 127 s six-way, 7.9x at six (round 8751). A budget under the pool multiple of a guard's own
// solo time fails in the pool, which is the opposite of what a budget is for, so four was wrong against that measurement
// and eight is the ceiling now. The point of the rule survives: a budget more than eight times its measurement is still
// refused, and so is one that spends twice its own budget. The measurement this reads is the POOL time (the number
// docs/guard-costs.json records for the guard run beside others), not the solo time - a guard's solo time is the smaller
// number and would make every honest budget look too big.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const RATIO = 8;
const FLOOR = 5;
const RE = /GUARD-BUDGET:\s*(\d+(?:\.\d+)?)\s*s/;

const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/guard-costs.json'), 'utf8'));
const rows = Array.isArray(doc.guards) ? doc.guards : [];
assert.ok(rows.length >= 12, 'the cost record was read (' + rows.length + ' guard(s))');

let checked = 0;
const over = [];
const tooSmall = [];
for (const row of rows) {
  const rel = row.guard;
  const measured = Number(row.seconds) || 0;
  if (!rel || !measured) continue;
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) continue;
  const head = fs.readFileSync(file, 'utf8').split('\n').slice(0, 40).join('\n');
  const m = RE.exec(head);
  if (!m) continue;
  const declared = Number(m[1]);
  const allowed = Math.max(FLOOR, RATIO * measured);
  checked += 1;
  if (declared > allowed) {
    over.push(rel + ': declares ' + declared + ' s, measured ' + measured + ' s in the pool, so at most ' + allowed + ' s');
  }
  // Round 15293 (w22): the other direction, which this rule never looked at. A budget under half the guard's measured
  // pool time is a guard that is being killed in the pool and counted as a failure - the same defect with the sign
  // flipped, and the reason round 14803 raised one at all.
  if (measured > 2 * declared) {
    tooSmall.push(rel + ': measured ' + measured + ' s in the pool but declares ' + declared + ' s, less than half');
  }
}
assert.ok(checked >= 5, 'the guards that declare a budget were checked (' + checked + ')');
assert.deepEqual(over, [], 'a declared budget is more than ' + RATIO + ' times its measured pool time:\n  ' + over.join('\n  '));
assert.deepEqual(tooSmall, [], 'a declared budget is less than half its measured pool time, so the guard is killed in the pool:\n  ' + tooSmall.join('\n  '));
console.log('PASS every declared budget is at most ' + RATIO + ' times its measured pool time (' + checked + ' guard(s) checked)');
