// Round 8858, the shape half: every chapter surface asks the player's one length reader.
//
// The defect was one question asked in six places instead of one, and a copy is only wrong on a file whose length
// the element does not know - which no ordinary fixture is. This counts the copies, so a seventh chapter surface
// cannot quietly ask the element again. The single direct read left is the reader's own fallback, for the case where
// the published reader is missing.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lines = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split('\n');
const from = lines.findIndex((l) => l.includes('var CH_KEY = "vp-chapters.v1"'));
const to = lines.findIndex((l) => l.includes('var loopA=null,loopB=null'));
assert.ok(from > 0 && to > from, 'the chapter block is where this round expects it (' + from + '..' + to + ')');
const code = lines.slice(from, to).filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l));

test('the chapter block reads the length in one place', () => {
  const direct = code.filter((l) => /vid\.duration/.test(l));
  assert.equal(direct.length, 1, 'only the reader fallback reads vid.duration: ' + JSON.stringify(direct));
  const at = code.findIndex((l) => l.includes('function chLen8858'));
  assert.ok(at >= 0, 'the chapter length reader exists');
  const atDirect = code.indexOf(direct[0]);
  assert.ok(atDirect > at && atDirect <= at + 2, 'and the one direct read is inside it (reader at ' + at + ', read at ' + atDirect + ')');
  assert.match(code[at + 1], /__vpFileLen8849/, 'the reader asks the published player reader');
});

test('the surfaces that need a length ask that reader', () => {
  const calls = code.filter((l) => /chLen8858\(\)/.test(l));
  assert.ok(calls.length >= 5, 'the marks, the outline, the loop chip, the split and the typed list ask it (' + calls.length + ')');
});

test('the marks divide by the length they read, not by the element', () => {
  const tick = code.find((l) => /tick\.style\.left/.test(l));
  assert.ok(tick, 'the tick line is still there');
  assert.match(tick, /len8858/);
});

test('the marks follow the length when the app learns it', () => {
  const at = lines.findIndex((l) => l.includes('function recordLen8812'));
  assert.ok(at >= 0, 'recordLen8812 exists');
  const body = lines.slice(at, at + 14).join('\n');
  assert.match(body, /__vpChapLenKnown8858/, 'recording a length repaints the chapter marks');
  assert.ok(code.some((l) => /window\.__vpChapLenKnown8858 = function/.test(l)), 'and the chapter block publishes the hook');
  assert.ok(code.some((l) => /__vpChapLenKnown8858 = function \(\) \{ chTicks\(\); chNowPaint411\(true\); \}/.test(l)), 'the hook draws the marks and the outline');
});
