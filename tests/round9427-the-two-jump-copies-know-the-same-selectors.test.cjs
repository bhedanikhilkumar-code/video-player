// Round 9427: the two copies of the jump know the same special selectors.
//
// A row whose target is not an element - a toast, a dialog, a card that only exists while open, a row that answers with
// a sentence - is handled by a selector check at the top of the jump. There are two copies of that jump: the feature
// finder's and the one the What's new card taps. Rounds 145, 189, 354 and 9426 were all one copy learning a selector
// the other did not, and each cost a round to find. This test reads both copies out of index.html and fails when they
// disagree, so the next divergence is caught by a test rather than by a person tapping a row that says it cannot be
// used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function bodyOf(startMarker, endMarker) {
  const at = src.indexOf(startMarker);
  assert.ok(at > 0, 'the source carries ' + startMarker);
  const end = src.indexOf(endMarker, at);
  assert.ok(end > at, 'the body of ' + startMarker + ' ends at ' + endMarker);
  return src.slice(at, end);
}
function selectorsIn(body) {
  return Array.from(new Set(Array.from(body.matchAll(/sel === "(#[A-Za-z0-9_-]+)"/g), (m) => m[1]))).sort();
}

// The What's new card's copy, and the feature finder's copy (which runs up to the finder table).
const card = selectorsIn(bodyOf('function favCtlJump(sel) {', '\n  function '));
const finder = selectorsIn(bodyOf('function jump(sel) {', 'var FEATS = ['));

assert.ok(card.length >= 3, 'the card copy was read (' + card.length + ' selectors)');
assert.ok(finder.length >= 3, 'the finder copy was read (' + finder.length + ' selectors)');
assert.deepEqual(card, finder,
  'the two jump copies must know the same special selectors.\n  only in the card copy: ' +
  JSON.stringify(card.filter((s) => finder.indexOf(s) < 0)) +
  '\n  only in the finder copy: ' + JSON.stringify(finder.filter((s) => card.indexOf(s) < 0)));

console.log('PASS both jump copies know the same ' + card.length + ' special selectors: ' + card.join(' '));
