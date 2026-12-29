/* Round 14119 (w12): the due check reads the store's fired map, and the claim is written before the card.

   The browser guard drives the four states a person sees. This one holds the two things only the source can show: the due
   filter reads the persisted map as well as this tab's memory, and the claim is written and read back before showDue517 -
   which is what makes two racing tabs settle on one ring instead of two. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
// Round 14131 (w16): the bundle's name comes from the helper's own list of the scripts the page names, so this test
// reads the page through tests/page-source.cjs like the other bundle readers, not index.html directly.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

assert.ok(app.includes('var FIRED517 = "vp-remind-fired517.v1"'), 'the fired marker has its own store');
assert.ok(app.includes('function firedMap517()'), 'and a reader that survives a reload');
assert.ok(app.includes('function claim517(key)'), 'and a claim');

const i = app.indexOf('function check517() {');
assert.ok(i >= 0, 'the bundle still has the due check');
const body = app.slice(i, app.indexOf('\n    }\n', i) + 6);
assert.ok(body.includes('fired517 = firedMap517()'), 'the due check reads the store, not only this tab\'s memory');
assert.ok(/!fired517\[r\.id \+ "@" \+ r\.at\]/.test(body), 'a reminder already in the store is not due again');
assert.ok(body.includes('if (!claim517(key517)) return;'), 'the card is gated on the claim');
const claim = body.indexOf('claim517(key517)');
const show = body.indexOf('showDue517(due)');
assert.ok(claim > 0 && show > claim, 'the claim is written before the card is shown');

// the claim itself: write, read back, and only the last writer keeps it
const c = app.indexOf('function claim517(key) {');
const claimBody = app.slice(c, app.indexOf('\n    }\n', c) + 6);
assert.ok(claimBody.includes('by: tab517'), 'the claim records which tab wrote it');
assert.ok(claimBody.includes('localStorage.setItem(FIRED517'), 'and is written to the store');
assert.ok(claimBody.includes('back[key].by === tab517'), 'and read back, so the tab that lost the race does not ring');
console.log('PASS the due check reads the store\'s fired map, the claim is written and read back before the card, and a reminder already fired is not due again');
