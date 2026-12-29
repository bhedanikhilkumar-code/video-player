// The queue told a screen reader "Tap Retry failed to try again." when the Retry failed chip appeared: the sentence ran the
// chip's own label into the rest of the words, so it read as if the retry had failed. It now names the chip: "Tap the Retry
// failed button to try again." This static check holds the sentence in all three languages and refuses the old spelling
// anywhere in the app's bundles - a half fix would leave Hindi and Gujarati readers with the old words.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const OLD = 'Tap Retry failed to try again.';
const NEW = 'Tap the Retry failed button to try again.';
const bundles = fs.readdirSync(root).filter((f) => /^app-.*\.js$/.test(f));
assert.ok(bundles.length >= 1, 'the tree carries its bundles, found ' + JSON.stringify(bundles));
const text = bundles.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
assert.equal(text.indexOf(OLD), -1, 'the old sentence is gone from every bundle');
assert.ok(text.indexOf(NEW) >= 0, 'the sentence that names the chip is in the bundle that announces it');
const row = text.match(/"Tap the Retry failed button to try again\.": \["([^"]+)", "([^"]+)"\]/);
assert.ok(row, 'and it carries a translation row');
assert.ok(row[1].trim().length > 5 && /[\u0900-\u097F]/.test(row[1]), 'the Hindi column is Hindi: ' + row[1]);
assert.ok(row[2].trim().length > 5 && /[\u0A80-\u0AFF]/.test(row[2]), 'the Gujarati column is Gujarati: ' + row[2]);
console.log('PASS the retry sentence names the chip, in English, Hindi and Gujarati');
