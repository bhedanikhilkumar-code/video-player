// Round 13194 (worker 8): the car-mode guard inherited land.py's 30 s default budget and overran it, so a landing that
// sampled it reported a hole instead of a pass - 13188 was refused with "BUDGET FAILURE
// tests/round432-car-visible.browser.cjs - it did not finish inside the 30.0 s budget it declares for itself, even run
// alone". Measured alone on 2026-12-21: 43, 41 and 41 s. It declares 120 s now, and this guard keeps the declaration
// honest: it has to exist, parse the way land.py parses it, and not sit under the guard's own cost.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, 'round432-car-visible.browser.cjs'), 'utf8');
const m = /GUARD-BUDGET:\s*(\d+(?:\.\d+)?)\s*s/.exec(src);
assert.ok(m, 'the car guard declares no GUARD-BUDGET, so land.py gives it the 30 s default it overran');
const secs = Number(m[1]);
assert.ok(secs >= 60, 'the car guard declares ' + secs + ' s against 43, 41 and 41 s measured alone - a declaration under its own cost is the hole this round is about');
console.log('ok the car guard declares ' + secs + ' s, against 43, 41 and 41 s measured alone');
