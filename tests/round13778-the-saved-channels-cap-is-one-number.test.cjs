// GUARD-BUDGET: 15 s - one pass over the assembled page.
//
// Round 13778 (w3-storage): the saved channels list caps at thirty, and the thirty was typed in six comparisons, in two
// sentences a person reads when the list refuses ("You can keep up to 30 channels. Remove one first." and "Some did not fit -
// saved channels stop at 30.") and in the restore line. CHAN_CAP is declared once now and both sides read it, the same shape as
// 13712, 13737 and the bin's round, on the list that only grows when someone is trying to keep something.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const declared = [...html.matchAll(/var CHAN_CAP\s*=\s*(\d+);/g)].map((m) => Number(m[1]));
assert.equal(declared.length, 1, 'the saved channels cap is declared once, not ' + declared.length + ' times');
const CAP = declared[0];

const hard = [...html.matchAll(/vpChans\.length\s*[<>]=?\s*(\d+)/g)].map((m) => Number(m[1])).filter((n) => n >= 10);
assert.equal(hard.length, 0, 'a saved channels comparison types the cap: ' + JSON.stringify(hard.slice(0, 4)));
assert.match(html, /vpChansValid407\)\.slice\(0, CHAN_CAP\)/, 'the load trims with the cap');

assert.match(html, /"You can keep up to " \+ CHAN_CAP \+ " channels\. Remove one first\."/, 'the refusal reads the cap');
assert.match(html, /"Some did not fit - saved channels stop at " \+ CHAN_CAP \+ "\."/, 'the left-out note reads the cap');
const typed = [...html.matchAll(/T\("([^"]*channels?[^"]*)"\)/g)].map((m) => m[1])
  .filter((txt) => /(?:keep up to|stop at)\s*\d/i.test(txt));
assert.equal(typed.length, 0, 'a channels sentence types the number: ' + JSON.stringify(typed.slice(0, 3)));

assert.match(html, /"Not added because the channel list is full at \{n\}: "\)\.replace\("\{n\}", CHAN_CAP\)/,
  'the restore line reads the cap');

const others = [...html.matchAll(/Not added because [^"]*\{n\}[^"]*"\)\.replace\("\{n\}",\s*(\d+)\)/g)].length;
assert.ok(others <= 5, 'the list lines still typing a cap went down to ' + others + ', not up');

console.log('PASS the saved channels cap is one number (' + CAP + '), its six comparisons and both sentences read it, and '
  + others + ' other list lines still type theirs');
