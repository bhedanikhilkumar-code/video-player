// Round 13300 (w11): the shape of the quiet-hours guard's budget declaration, read from the tree in under a second. The
// number is only worth writing if land.py's own reader takes it, so this asserts the declaration in the form that reader
// matches and that it is sized for the load rather than for the idle measurement.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const guardPath = path.join(root, 'tests/round13067-the-quiet-hours-alarm-leaves-a-record.browser.cjs');
assert.ok(fs.existsSync(guardPath), 'the guard is in the tree');
const src = fs.readFileSync(guardPath, 'utf8');
// land.py: GUARD_BUDGET = re.compile(r'GUARD-BUDGET:\s*(\d+(?:\.\d+)?)\s*s') against the guard's leading comment.
const leading = src.split(/\n(?=const |\(async|'use strict')/)[0];
const m = /GUARD-BUDGET:\s*(\d+(?:\.\d+)?)\s*s/.exec(leading);
assert.ok(m, 'the guard declares its own budget in its leading comment');
const declared = Number(m[1]);
assert.ok(declared >= 76, 'the budget is at least twice the 38 s this guard takes alone on an idle box, not the idle number itself: ' + declared);
assert.ok(declared <= 180, 'and not so large that a landing reserves minutes for one guard: ' + declared);
assert.ok(/measured 38 s alone/.test(leading), 'the declaration carries the measurement it is derived from');
assert.ok(/30 s default/.test(leading), 'and names the default it was inheriting, so the next reader knows the 30 s was never the file\'s claim');
console.log('round 13300 shape: the guard declares ' + declared + ' s, in the form land.py reads');
