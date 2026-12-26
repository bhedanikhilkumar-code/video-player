// Round 14403 (tooling, w3-storage): a declared budget is at most four times what the guard measured in the pool.
//
// land.py keeps the guards that DRIVE a touched file whatever they declare, and prices the sample at the declared number.
// Ten guards declaring 20-120 s while finishing in 68 ms to 18 s read as 420 s, and a round that would have fitted its
// call refused with "this round's own sample does not fit this call". docs/guard-costs.json is the pool measurement; this
// holds every declared budget to four times it, with a five second floor because a node guard pays its own startup before
// it has checked anything. A guard the record has never measured is not judged here - that is what the sweep is for.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const RATIO = 4;
const FLOOR = 5;
const RE = /GUARD-BUDGET:\s*(\d+(?:\.\d+)?)\s*s/;

const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/guard-costs.json'), 'utf8'));
const rows = Array.isArray(doc.guards) ? doc.guards : [];
assert.ok(rows.length >= 12, 'the cost record was read (' + rows.length + ' guard(s))');

let checked = 0;
const over = [];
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
}
assert.ok(checked >= 5, 'the guards that declare a budget were checked (' + checked + ')');
assert.deepEqual(over, [], 'a declared budget is more than ' + RATIO + ' times its measured pool time:\n  ' + over.join('\n  '));
console.log('PASS every declared budget is at most ' + RATIO + ' times its measured pool time (' + checked + ' guard(s) checked)');
