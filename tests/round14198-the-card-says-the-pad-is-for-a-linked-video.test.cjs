/* Round 14198 (w12): the card's line and the pad's refusal are one sentence.
 *
 * The browser guard drives both surfaces. This one holds the source: the card's hint is built from the same string literal the
 * refusal uses (so the two cannot drift apart in a later edit), that sentence has its Hindi and Gujarati in the translation
 * table, and the hint is added to the Gesture pad card itself. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = (html.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const SENTENCE = 'The pad works with a linked video. Your own file uses the player\'s own controls.';
assert.ok(app.includes('T("' + SENTENCE + '")'), 'the sentence is asked for through T(), so it is translated where it is shown');
const literal = app.split('"' + SENTENCE + '"').length - 1;
assert.ok(literal >= 3, 'the refusal, the card line and its repaint all carry the one sentence (' + literal + ' copies)');
assert.ok(app.includes('T(own ? "' + SENTENCE + '"'), 'the pad\'s refusal still asks for it through T()');
assert.ok((app.split('T("' + SENTENCE + '")').length - 1) >= 2, 'and the card line and its repaint do too');

// the row exists, in two languages
const esc = SENTENCE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const row = app.match(new RegExp('"' + esc + '":\\s*\\[([^\\]]*)\\]'));
assert.ok(row, 'the sentence has a translation row');
const parts = (row[1].match(/"[^"]*"/g) || []).map((x) => x.slice(1, -1));
assert.equal(parts.length, 2, 'the row carries Hindi and Gujarati: ' + row[1].slice(0, 60));
parts.forEach((x, i) => assert.ok(x.replace(/\s/g, '').length > 4, 'column ' + i + ' is not empty'));

// the hint lands on the gesture card, and is repainted with the language
assert.ok(app.includes('id = "gpOwnFileHint"') || app.includes('p.id = "gpOwnFileHint"'), 'the card line has its own element');
assert.ok(app.includes('$("ctl-gestures")'), 'and it is added to the Gesture pad card');
const block = app.slice(app.indexOf('gpOwnFileHint') - 400, app.indexOf('gpOwnFileHint') + 900);
assert.ok(/__relang/.test(block), 'and it repaints when the language changes');
console.log('PASS the card line and the pad refusal are the same translated sentence, with Hindi and Gujarati, added to the Gesture pad card');
