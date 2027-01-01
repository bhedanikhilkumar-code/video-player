// GUARD-BUDGET: 15 s - it reads one JSON record and a dozen guard headers; nothing is spawned.
//
// Round 13475 (w9): a browser guard that runs past its budget says so, and the cost record is what the next landing reads.
//
// The sweep and a landing now agree on the kind default (60 s for a .browser.cjs, 30 s otherwise), which fixed the class w6
// found: a sweep giving an undeclared guard five seconds. But nothing yet notices when a guard GROWS past the default, and a
// guard killed at its budget records as nothing rather than as red, which is a silence that reads as a pass.
//
// So the sweep's own document is kept as docs/guard-costs.json - the measured cost of each guard it ran - and this guard
// holds the rule against it: a guard whose measured cost is over its effective budget must declare a GUARD-BUDGET at or above
// that cost. A list would be true today; this stays true as long as the record is refreshed by scripts/record-guard-costs.py.
//
// It fails on the base because the record does not exist there, and names that rather than passing quietly.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
// Round 13477 (w9): the nightly browser sample records its own slice to a file and points this guard at it, so the rule runs
// against tonight's measurement rather than against the last committed record.
const RECORD = process.env.VP_GUARD_COSTS || path.join(ROOT, 'docs', 'guard-costs.json');

assert.ok(fs.existsSync(RECORD),
  'docs/guard-costs.json is missing, so nothing records what the browser guards cost: ' + RECORD);
const doc = JSON.parse(fs.readFileSync(RECORD, 'utf8'));
assert.ok(Array.isArray(doc.guards) && doc.guards.length > 0,
  'the cost record carries no guards, so this check would pass by measuring nothing');

function leadingComment(src) {
  const out = [];
  for (const line of src.split('\n')) {
    const t = line.trim();
    if (!t) { if (out.length) out.push(line); continue; }
    if (t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('#!')) { out.push(line); continue; }
    break;
  }
  return out.join('\n');
}

const missing = [];
const over = [];
const stale = [];
for (const rec of doc.guards) {
  const file = path.join(ROOT, rec.guard);
  if (!fs.existsSync(file)) { missing.push(rec.guard); continue; }
  const head = leadingComment(fs.readFileSync(file, 'utf8'));
  const m = head.match(/^\s*\/\/\s*GUARD-BUDGET:\s*([0-9]+(?:\.[0-9]+)?)\s*s/m);
  const declared = m ? parseFloat(m[1]) : null;
  const kind = rec.guard.endsWith('.browser.cjs') ? 60 : 30;
  // Round 16458 (w12): the record carries the budget each guard declares now, so this reads the number the record holds
  // instead of re-deriving it. A record that disagrees with the guard's own header is a record that would rank the guard
  // against the wrong number, which is the mistake this field exists to stop.
  const budget = typeof rec.budget_seconds === 'number' ? rec.budget_seconds : (declared === null ? kind : declared);
  if (typeof rec.declared_seconds === 'number' && declared !== null && rec.declared_seconds !== declared) {
    stale.push(rec.guard + ': the record says ' + rec.declared_seconds + ' s, the guard declares ' + declared + ' s');
  }
  if (rec.seconds > budget) over.push({ guard: rec.guard, seconds: rec.seconds, budget, declared });
}

// Round 17369 (w29): a guard that declares its budget twice is the shape that made round16523 read as 120 s here and
// 240 s in the record - the leading comment is read with a first match, so the second line is dead text the next reader
// disagrees with. One declaration per file, checked across the whole tree rather than only the guards the record holds.
const twice = [];
for (const f of fs.readdirSync(path.join(ROOT, 'tests')).filter((n) => n.endsWith('.cjs'))) {
  const head = leadingComment(fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8'));
  const decls = head.match(/^\s*\/\/\s*GUARD-BUDGET:/gm) || [];
  if (decls.length > 1) twice.push('tests/' + f + ': ' + decls.length + ' declarations');
}
assert.deepEqual(twice, [],
  'these guards declare their budget more than once, so the reader takes one number and the record another: '
  + JSON.stringify(twice));

assert.deepEqual(missing, [],
  'the record names guards that no longer exist, so it is stale and measuring nothing: ' + missing.join(', '));
assert.deepEqual(stale, [],
  'the record and these guards disagree about the budget they declare, so the record ranks them against the wrong number: '
  + JSON.stringify(stale));
assert.deepEqual(over, [],
  'these guards ran past the budget they have and declare nothing, so a kill at their budget would read as nothing: '
  + JSON.stringify(over));

console.log('OK ' + doc.guards.length + ' recorded guard(s) fit the budget they have; the slowest is '
  + Math.max.apply(null, doc.guards.map(g => g.seconds)) + ' s');
