// Round 14023 (w14): the two visual guards wait for the samples card to settle before they click it.
//
// round574-visual and round715-visual were red in w19's census with `locator.click: Timeout 8000ms exceeded` on
// '#wavSamples555 summary'. The setup both share loads a wav, plays it, and clicks a card that sits 52,214 px down a
// page still growing as the workbench renders, so the click races the layout. Both now wait for the card's own height
// to hold still for three reads, and give the click 15 s instead of the default 8. This is the cheap static pin: the
// wait and the budget cannot quietly disappear from either guard without a red here, and the two browser guards are
// measured by their own runs (574 exit 0 in 107 s, 715 PASS) because they are too slow to sit in a landing's test phase.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const GUARDS = ['round574-visual.browser.cjs', 'round715-visual.browser.cjs'];

for (const name of GUARDS) {
  const src = fs.readFileSync(path.join(root, 'tests', name), 'utf8');
  assert.match(src, /__vpSamplesSettle/, name + ': waits for the samples card to settle before clicking it');
  assert.match(src, /same>=3|same >= 3/, name + ': the wait is three reads of an unchanged height, not a sleep');
  assert.match(src, /#wavSamples555 summary'\)\.click\(\{timeout:15000\}\)/, name + ': the click is given 15 s, not the 8 s default');
  assert.doesNotMatch(src, /#wavSamples555 summary'\)\.click\(\);/, name + ': the bare click is gone');
}
console.log('PASS both visual guards settle the samples card before clicking it, and neither has the bare 8 s click');
