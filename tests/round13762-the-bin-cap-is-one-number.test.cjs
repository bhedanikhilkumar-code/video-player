// GUARD-BUDGET: 15 s - one pass over the assembled page.
//
// Round 13762 (w3-storage): the bin's cap of 20 was typed in the six places that trim the list, in the panel's hint ("The bin
// keeps the last 20 removals - anything older cannot be brought back.") and in the restore line, so the sentence and the trim
// could only drift. BIN_CAP is declared once now and both sides read it - the same shape as 13712 for the queue and 13737 for
// Watch later, on the list a person reaches for when they want something back.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const declared = [...html.matchAll(/var BIN_CAP\s*=\s*(\d+);/g)].map((m) => Number(m[1]));
assert.equal(declared.length, 1, 'the bin cap is declared once, not ' + declared.length + ' times');
const CAP = declared[0];

const trims = [...html.matchAll(/binItems(?:\.length\s*>=\s*|\.slice\(0,\s*)(\d+)/g)].map((m) => Number(m[1]))
  .concat([...html.matchAll(/beforeCap8240\s*>\s*(\d+)/g)].map((m) => Number(m[1])));
assert.equal(trims.length, 0, 'a bin trim types the number: ' + JSON.stringify(trims.slice(0, 4)));

assert.match(html, /"The bin keeps the last " \+ BIN_CAP \+ " removals - anything older cannot be brought back\."/,
  'the panel hint reads the cap');
const typedHint = [...html.matchAll(/T\("([^"]*bin keeps the last[^"]*)"\)/g)].filter((m) => /\d/.test(m[1]));
assert.equal(typedHint.length, 0, 'the panel hint types the number: ' + JSON.stringify(typedHint.map((m) => m[1])));

assert.match(html, /"Not added because the recently removed list is full at \{n\}: "\)\.replace\("\{n\}", BIN_CAP\)/,
  'the restore line reads the cap');

const others = [...html.matchAll(/Not added because [^"]*\{n\}[^"]*"\)\.replace\("\{n\}",\s*(\d+)\)/g)].length;
assert.ok(others <= 6, 'the list lines still typing a cap went down to ' + others + ', not up');

console.log('PASS the bin cap is one number (' + CAP + '), its six trims and its hint read it, and ' + others
  + ' other list lines still type theirs');
