/* Round 14169 (w12): the pad's line and its label choose their words by the brightness switch.
 *
 * The browser guard drives the pad. This one holds what only the source can show: both painters branch on prefs.padBright,
 * the new sentence exists in Hindi and Gujarati, the label reuses the brightness row the card already has (so the two can
 * never drift), and the switch itself repaints both at once - a sentence that only corrects itself after a reload is wrong
 * for as long as the person is looking at it. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = (html.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

// the visible line chooses its words by the switch
assert.ok(app.includes('prefs.padBright ? T("Swipe up or down: volume (left third: brightness)") : T("Swipe up or down: volume")'),
  'the pad line picks the brightness words when the switch is on');
// and the label appends the sentence the card already carries
assert.ok(app.includes('(prefs.padBright ? T("Swipe up or down on the left third of the gesture pad to change picture brightness. The rest of the pad still changes volume.") + " " : "")'),
  'the aria-label adds the left-third sentence when the switch is on');

// the words exist in all three languages
const row = app.match(/"Swipe up or down: volume \(left third: brightness\)":\s*\[([^\]]*)\]/);
assert.ok(row, 'the new line has a translation row');
const parts = (row[1].match(/"[^"]*"/g) || []).map((x) => x.slice(1, -1));
assert.equal(parts.length, 2, 'the row carries Hindi and Gujarati: ' + row[1].slice(0, 80));
parts.forEach((x, i) => assert.ok(x.replace(/\s/g, '').length > 4, 'column ' + i + ' is not empty'));
const shared = app.match(/"Swipe up or down on the left third of the gesture pad to change picture brightness\. The rest of the pad still changes volume\.":\s*\[/);
assert.ok(shared, 'and the label sentence it reuses is the card\'s own row, already translated');

// the switch repaints both painters, so the words change where the person is looking
assert.ok(app.includes('chipRow267("padBrightRow267"'), 'the brightness switch is built where it was');
assert.ok(app.includes('prefs.padBright = v === 1; (window.__relang || []).forEach('), 'and flipping it repaints the language-dependent painters, so the words change where the person is looking');
console.log('PASS the pad line and the label both choose their words by the brightness switch, the new sentence is in Hindi and Gujarati, the label reuses the card\'s own row, and the switch repaints both');
