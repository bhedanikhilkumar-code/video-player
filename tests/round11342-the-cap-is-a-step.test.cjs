// Round 11342 (worker 4), from main: the deep proof of this round is a browser guard that walks the list to its last match -
// tests/round11342-every-favourite-match-is-reachable.browser.cjs, 150 rows then 22 steps to 3,439. It costs 78 s and a landing
// call has 118 s for the gate, the commit and the merge, so the landing names this fast proof instead: the bundle really
// carries the step, the reset, the button and the translated label, and the note names the drawn count rather than the cap.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
// Round 13001 (w2): the bundle the page loads, asked of the reader the app's own tests use, so this file cannot end up
// measuring a page with no script in it.
const bundle = require('./page-source.cjs').namedScripts().filter((n) => /^app-1\.[0-9a-f]+\.js$/.test(n));
assert.ok(bundle.length, 'the page names its bundle: ' + JSON.stringify(bundle));
const src = fs.readFileSync(path.join(root, bundle[0]), 'utf8');

assert.match(src, /var favCapDrawn10014 = FAV_MATCH_CAP10014, favCapQuery10014 = null;/, 'the drawn cap and the query it belongs to are state');
assert.match(src, /if \(fvQ9882 !== favCapQuery10014\) \{ favCapQuery10014 = fvQ9882; favCapDrawn10014 = FAV_MATCH_CAP10014; \}/, 'a new query starts the step again');
assert.match(src, /fvShow206 = fvShow206\.slice\(0, favCapDrawn10014\);/, 'the list is sliced to the drawn cap, not the constant');
assert.match(src, /moreBtn10014\.textContent = T\("Show more matches"\);/, 'the note offers the next step');
// Round NUMBER: the step is written as a max now - favCapDrawn10014 = Math.max(favCapDrawn10014, shown) + FAV_MATCH_CAP10014 -
// so a render that is behind what the list has shown cannot move the cap backwards. The rule is the same: one more cap per tap.
assert.match(src, /favCapDrawn10014 = Math\.max\(favCapDrawn10014, shown\) \+ FAV_MATCH_CAP10014;/, 'and the step adds one cap');
// Round NUMBER: the note counts what the list actually shows (shown), not the cap - a later round made it truthful to the rows
// on screen rather than to the limit it is drawing to. The rule this guard exists for is unchanged: the sentence carries a number
// that matches the list.
assert.match(src, /T\("Showing the first"\) \+ " " \+ shown/, 'the note names what is shown, so the count stays truthful');
assert.match(src, /"Show more matches": \["[^"]+"\s*,\s*"[^"]+"\]/, 'and the label has both translation rows');
console.log('PASS the cap is a step: state, reset, slice, button and the translated label are all in ' + bundle[0]);
