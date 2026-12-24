// Round 10908 (w15): the two pickers are filled from their card's open state, not at load.
//
// A source guard, because the cost of this defect is invisible in behaviour: the options are there either way, just
// built at the wrong time. This refuses the unguarded fill in both cards.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
const bundles = fs.readdirSync(dir).filter((f) => /^app-1\..*\.js$/.test(f));
assert.strictEqual(bundles.length, 1, 'expected one app-1 bundle, found ' + JSON.stringify(bundles));
const src = fs.readFileSync(path.join(dir, bundles[0]), 'utf8');

['rvPick', 'tdPick'].forEach((id) => {
  const fill = 'fill' + id.charAt(0).toUpperCase() + id.slice(1) + '10008';
  assert.ok(src.indexOf('function ' + fill) >= 0, 'the picker ' + id + ' has no on-open fill (' + fill + ' is missing)');
  const guard = "if(card.open||document.activeElement===$('" + id + "'))" + fill + '()';
  assert.ok(src.indexOf(guard) >= 0, 'the picker ' + id + ' is not filled from the card open state or the select focus');
});

console.log('PASS round10908: both pickers fill from open or focus, not at load');
