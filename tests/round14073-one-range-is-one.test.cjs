/* Round 14073 (w11): adding a single clip range says "Added 1 ranges to the batch".
   The clip-range box counts what it added and prints T('Added {n} ranges to the batch.') with {n} replaced, and it has no
   singular form: one range gives "Added 1 ranges to the batch." The same call site already distinguishes the empty case
   ("No usable ranges in the list."), so the missing branch is the one-range case, not a missing sentence.
   The guard asks the call site and the rows together: the one-range branch must exist, and the sentence it prints must have
   its Hindi and Gujarati rows like every other sentence in the app. */
const assert = require('node:assert/strict');
const path = require('node:path');

process.chdir(path.join(__dirname, '..'));

const src = require('./page-source.cjs')();
const SINGULAR = 'Added 1 range to the batch.';
const PLURAL = 'Added {n} ranges to the batch.';

// fixture: a call site without the branch must be reported, and the branch must be a real one
function branches(src, callSite) {
  return /added\s*===\s*1\s*\?/.test(callSite) && callSite.indexOf(SINGULAR) >= 0;
}
const OLD = "state.textContent=added?T('Added {n} ranges to the batch.')";
assert.equal(branches(src, OLD), false, 'the fixture: a call site without the one-range branch is reported');
const NEW = "state.textContent=added?(added===1?T('Added 1 range to the batch.'):T('Added {n} ranges to the batch.'))";
assert.equal(branches(src, NEW), true, 'and the fixed call site passes');

const at = src.indexOf("state.textContent=added?");
assert.ok(at > 0, 'the clip-range status line is in the page');
const callSite = src.slice(at, at + 220);
assert.equal(branches(src, callSite), true, 'adding one range says "Added 1 ranges to the batch" - the call site needs a one-range branch');

const row = new RegExp('"' + SINGULAR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '":\\s*\\["([^"]+)",\\s*"([^"]+)"\\]');
const m = src.match(row);
assert.ok(m, 'the one-range sentence has its Hindi and Gujarati rows');
assert.match(m[1], /[\u0900-\u097F]/, 'the Hindi row is Hindi: ' + m[1]);
assert.match(m[2], /[\u0A80-\u0AFF]/, 'the Gujarati row is Gujarati: ' + m[2]);
assert.ok(src.indexOf('"' + PLURAL + '"') > 0, 'the plural sentence is still there for two or more');
console.log('round14073: one range reads "Added 1 range to the batch." and two or more keep "Added {n} ranges to the batch."');
