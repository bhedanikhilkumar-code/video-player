// Round 13186 (w3-storage): a guard that can be sampled declares a budget it can meet.
//
// Round 8738's dock-reason guard declared no GUARD-BUDGET, so it inherited land.py's 30.0 s default. Measured on this box it
// takes 34-41 s, so every landing that sampled it read a budget failure and excused it by name - and a guard excused by name
// on every landing is a guard nobody runs. The declaration is the fix; this test pins it, and pins the headroom so the number
// cannot be lowered back under the readings it was set from.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const FILE = 'tests/round8738-dock-reason-lines-speak-the-readers-language.browser.cjs';
const src = fs.readFileSync(path.join(__dirname, '..', FILE), 'utf8');
const lines = src.split('\n');
const at = lines.findIndex((l) => /GUARD-BUDGET:\s*\d+\s*s/.test(l));
assert.ok(at >= 0, 'the dock-reason guard declares a budget of its own instead of inheriting the 30 s default: ' + FILE);

// The declaration is a block comment: the budget on its first line, the readings it was set from on the next few.
const block = [];
for (let i = at; i < lines.length && i < at + 12; i++) { block.push(lines[i]); if (lines[i].indexOf('*/') >= 0) break; }
const decl = block.join(' ');
const declared = Number(/GUARD-BUDGET:\s*(\d+)\s*s/.exec(decl)[1]);
const readings = Array.from(decl.matchAll(/(\d+(?:\.\d+)?)\s*s\b/g)).map((m) => Number(m[1])).filter((n) => n !== declared);
assert.ok(readings.length >= 3, 'and states the readings it was set from: ' + JSON.stringify(readings));
const worst = Math.max.apply(null, readings);
assert.ok(declared >= worst * 2, 'with real headroom above the worst reading: declared ' + declared + ' s, worst measured ' + worst + ' s');

console.log('PASS the dock-reason guard declares ' + declared + ' s, twice the worst of the readings it names (' + worst + ' s)');
