/* Round 14148 (w12): the held line, in the source and in all three languages.
 *
 * The browser guard drives the four states a person sees. This one holds what only the source can show: the held state
 * chooses its own words, the translation row for those words exists in Hindi and Gujarati (a sentence fixed only in English
 * leaves the other two readers with the same false promise), and the held state still drops the clock time - the sentence
 * "Held at 4:58 (11:45 PM)" would put back the stop time the round before this one took away. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = (html.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

// the words a held timer uses, and the running ones it must not lose
assert.ok(app.includes('T(sleepHeldN ? "Held at " : "Pauses in ")'), 'the label chooses its words by whether the timer is held');
assert.ok(app.includes('"Held at ": ['), 'and the held words have a translation row');
const row = app.match(/"Held at ": \[([^\]]*)\]/);
assert.ok(row, 'the row is a two-language pair');
const parts = row[1].split('", "');
assert.equal(parts.length, 2, 'the row carries Hindi and Gujarati, not English twice: ' + row[1].slice(0, 80));
parts.forEach((x, i) => assert.ok(x.replace(/[",\s]/g, '').length > 2, 'column ' + i + ' is not empty'));

// the held state still drops the stop clock, which is what makes the short sentence true
const render = app.slice(app.indexOf('function sleepRender()'), app.indexOf('function sleepRender()') + 3000);
assert.ok(/if \(sleepHeldN\) sleepStopTxt = "";/.test(render), 'a held timer shows no stop clock');
assert.ok(render.indexOf('if (sleepHeldN) sleepStopTxt = "";') < render.indexOf('sleepLabel.innerHTML'), 'and drops it before the line is written');

// the running state keeps its words, and so does the off state
assert.ok(app.includes('"Pauses in ": ['), 'the running words still exist');
assert.ok(/T\("Off"\)/.test(render), 'and a timer that is off still says Off');
console.log('PASS the held timer chooses "Held at ", the row exists in Hindi and Gujarati, the stop clock stays dropped, and the running and off states keep their words');
