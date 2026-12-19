// Run: node tests/round7429-moment-writers-guarded.test.cjs
// Round 7429: rounds 7427 and 7428 guarded five moment writers one at a time and still missed
// four - the rename in the moments list, moments added from a link, chapters saved as moments
// and the spoken-line moment. This checks every marksSave() call site at once: if a toast sits
// in the same statement (or the next line), the handler must keep what marksSave() returned and
// only speak when the write went through. marksSave() reports a refused write since round 7424.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lines = require('./page-source.cjs')().split('\n');
const bad = [];
let sites = 0;
lines.forEach(function (line, i) {
  if (line.indexOf('marksSave()') < 0) return;
  sites++;
  const window = line + ' ' + (lines[i + 1] || '');
  if (window.indexOf('toast(') < 0) return;
  const keep = line.match(/var (\w+) = marksSave\(\)/);
  if (!keep) { bad.push((i + 1) + ': no result kept'); return; }
  // Round 12781 (w3-storage): two shapes guard a sentence, and the second is the stronger one - an early return
  // on the refusal, which also stops the handler before it can paint a state the device refused. Requiring only
  // the inline form made this guard fail on a site that had been fixed in the better of the two ways.
  const inline = window.indexOf('if (' + keep[1] + ' !== false) toast(') >= 0;
  const early = window.indexOf('if (' + keep[1] + ' === false)') >= 0 && window.indexOf('return;') >= 0;
  if (!inline && !early) bad.push((i + 1) + ': toast not guarded by ' + keep[1]);
});
assert.ok(sites >= 8, 'expected the moment writers to be present, saw ' + sites);
assert.deepEqual(bad, [], 'moment writers that speak without checking the write: ' + bad.join(' | '));
console.log('round7429 ok: all ' + sites + ' marksSave() sites keep their result, every moment toast is guarded');
