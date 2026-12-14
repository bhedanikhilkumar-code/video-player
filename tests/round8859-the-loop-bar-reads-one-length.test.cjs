// Round 8859, the shape half: the loop card's A/B bar asks the player's one length reader.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lines = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split('\n');
const from = lines.findIndex((l) => l.includes('var wrap = $("lpSeekWrap"), bar = $("lpSeekBar"), vid = $("lpVideo");'));
const to = lines.findIndex((l) => l.includes('window.addEventListener("resize", paint);'));
assert.ok(from > 0 && to > from, 'the A/B bar block is where this round expects it (' + from + '..' + to + ')');
const code = lines.slice(from, to).filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l));

test('the A/B bar reads the length in one place', () => {
  const direct = code.filter((l) => /vid\.duration/.test(l));
  assert.equal(direct.length, 1, 'only the reader fallback reads vid.duration: ' + JSON.stringify(direct));
  const at = code.findIndex((l) => l.includes('function loopBarLen8859'));
  assert.ok(at >= 0, 'the bar length reader exists');
  const atDirect = code.indexOf(direct[0]);
  assert.ok(atDirect > at && atDirect <= at + 2, 'and the one direct read is inside it (reader at ' + at + ', read at ' + atDirect + ')');
  assert.match(code[at + 1], /__vpFileLen8849/, 'the reader asks the published player reader');
});

test('the paint, the drag and the two guards ask that reader', () => {
  const calls = code.filter((l) => /loopBarLen8859\(\)/.test(l));
  assert.ok(calls.length >= 4, 'the band, the drag and both guards ask it (' + calls.length + ')');
});

test('the bar follows the length when the app learns it', () => {
  const at = lines.findIndex((l) => l.includes('function recordLen8812'));
  assert.ok(at >= 0, 'recordLen8812 exists');
  const body = lines.slice(at, at + 18).join('\n');
  assert.match(body, /__vpLoopPaint8859/, 'recording a length repaints the bar');
  assert.ok(code.some((l) => /window\.__vpLoopPaint8859 = paint;/.test(l)), 'and the bar publishes the hook');
});
