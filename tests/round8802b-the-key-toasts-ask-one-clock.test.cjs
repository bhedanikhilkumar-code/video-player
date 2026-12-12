// Round 8802, the shape half: the key toasts that name a time ask one clock.
//
// The defect this round fixed was a copy of the minute arithmetic, and a copy is only wrong for files past an hour,
// which no short fixture shows. This counts the copies so the two lines cannot drift back to keeping their own.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lines = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split('\n');
const one = (prefix) => {
  const hits = lines.filter((l) => l.startsWith(prefix));
  assert.equal(hits.length, 1, prefix.trim() + ' appears exactly once');
  return hits[0];
};
const tLine = one('      else if (k === "t" || k === "T")');
const eLine = one('      else if (k === "e" || k === "E")');

test('both key toasts that name a time ask the shared clock and keep no minutes of their own', () => {
  for (const [name, line] of [['T', tLine], ['E', eLine]]) {
    assert.match(line, /lpT8802\(/, name + ' asks the shared clock');
    assert.doesNotMatch(line, /Math\.floor\([^)]*\/ ?60/, name + ' keeps no minutes of its own');
  }
});

test('the shared clock is the player clock, and the left line still allows for the speed', () => {
  const at = lines.findIndex((l) => l.includes('var lpT8802 = function'));
  assert.ok(at >= 0, 'the helper exists');
  assert.match(lines[at + 2], /__vpClock8816/, 'the helper asks the player clock');
  assert.match(eLine, /playbackRate/, 'the left line still divides by the speed');
});
