// Round 11500: rounds 11310 and 11319 gave three storage surfaces the sentence they need when the browser refuses access
// to the device's storage - the card, the Storage check and the settings meter. This pin keeps all three: the sentence,
// the flag each surface sets when the read throws, and the branch that shows the sentence instead of a measurement.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const source = pageSource();
const SENTENCE = "Could not read this device's storage";
const count = (source.match(new RegExp(SENTENCE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
assert.ok(count >= 3, 'the sentence is there for each of the three surfaces (found ' + count + ')');
// the card, the check and the meter each catch the refused read into a flag of their own
assert.match(source, /catch \(e\) \{ blockedNEXT = true; \}/, 'the storage card catches the refused read');
assert.match(source, /catch \(e\) \{ blockedNEXT = true; \}\n\s+items\.sort/, 'the Storage check catches it in measure()');
assert.match(source, /catch \(e\) \{ storBlockedNEXT = true; \}/, 'the settings meter catches it');
// and each branch shows the sentence rather than a measurement it could not make
assert.match(source, /if \(hint && blockedNEXT\) hint\.textContent = T\("Could not read this device's storage - the browser is blocking it\. Nothing here can be cleared until it allows access\."\)/, 'the card shows the sentence instead of its list');
assert.match(source, /m\.blocked \? T\("Could not read this device's storage - the browser is blocking it\."\)/, 'the check shows the sentence instead of a percentage');
assert.match(source, /storBlockedNEXT \? T\("Saved on this device:"\)/, 'the meter shows the sentence instead of 0 B');
console.log('PASS the three storage surfaces all say when they cannot read the device');
