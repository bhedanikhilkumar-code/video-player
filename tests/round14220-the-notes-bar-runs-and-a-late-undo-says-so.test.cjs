/* Round 14220 (w12): the note's bar starts where the note is painted, and a late Alt+Z answers.
 *
 * The browser guard drives both. This one holds the source: the drain class is added in the same block that sets the note's
 * own --tms (so the bar and the life are set by one call, which is the rule round 9385 wrote), the late-Undo sentence exists
 * in Hindi and Gujarati, and the key handler says it instead of returning silently when no undo is live. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
// Round 14275 (w19): the bundle name comes from the page the way page-source reads it. Reading index.html here
// directly is the shape round 9351 refuses - a page read on its own stops naming its scripts once the script
// moves out of it - and it is the same one-line move w6 made for three readers in round 14218.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

// the bar is started by the same call that sets the note's life
const paint = app.slice(app.indexOf("toastEl.style.setProperty('--tms'"), app.indexOf("toastEl.style.setProperty('--tms'") + 700);
assert.ok(/classList\.add\("vp-drain"\)/.test(paint), 'the paint starts the bar where it sets --tms: ' + paint.slice(0, 160).replace(/\n/g, ' '));
assert.ok(paint.indexOf('--tms') < paint.indexOf('vp-drain'), 'and sets the life before the bar runs');

// the late answer
assert.ok(app.includes('T("Too late to undo - that offer has gone.")'), 'the late answer is asked for through T()');
const row = app.match(/"Too late to undo - that offer has gone\.":\s*\[([^\]]*)\]/);
assert.ok(row, 'the sentence has a translation row');
const parts = (row[1].match(/"[^"]*"/g) || []).map((x) => x.slice(1, -1));
assert.equal(parts.length, 2, 'the row carries Hindi and Gujarati: ' + row[1].slice(0, 60));
parts.forEach((x, i) => assert.ok(x.replace(/\s/g, '').length > 4, 'column ' + i + ' is not empty'));

// the key handler: a live undo still clicks, and with none it says so once
// Round 15406 (w22): the handler grew past the 1400 characters this window held, so the guard failed on a bundle whose
// handler still remembers the offer, still says the sentence and still clicks a live undo - measured: lastUndo14220 at
// +1625, the sentence at +1758, btn.click() at +1858 from the anchor. The window is wider than the handler now.
const key = app.slice(app.indexOf('if (!e.altKey || e.ctrlKey'), app.indexOf('if (!e.altKey || e.ctrlKey') + 3200);
assert.ok(/lastUndo14220/.test(key), 'the handler remembers the last offer it made');
assert.ok(key.includes('Too late to undo'), 'and says the offer has gone when there is no live undo');
assert.ok(key.indexOf('btn.click()') > key.indexOf('Too late to undo'), 'while a live undo still clicks its button');
assert.ok(/lastUndo14220 = null;/.test(key), 'and says it once, not on every press after');
console.log('PASS the bar starts where the note is painted, and a late Alt+Z says the offer has gone, in three languages');
