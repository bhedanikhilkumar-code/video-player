// Round 11022 (worker 11): every per-channel chip says which channel the 30-cap dropped.
//
// The four per-channel stores keep 30 channels and drop the oldest to make room. Round 9839 taught the chips to name every
// channel the save dropped and to say why ("Some did not fit - saved channels stop at 30."), because the chip only ever named
// the one it kept. The four handlers are separate copies; this pin holds them together, so a fifth store or an edit to one
// cannot quietly go back to dropping a channel in silence.
//
// Mutation check: take the dropped-channel sentence out of any one chip and this goes red.
const assert = require('node:assert/strict');

const html = require('./page-source.cjs')();
// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.
const CHAN_CAP = Number((html.match(/var CHAN_CAP = (\d+);/) || [])[1]);
assert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');

function closeOf(src, from) {
  const open = src.indexOf('{', from);
  assert.ok(open > 0, 'expected a block');
  let depth = 0, q = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && src[i + 1] === '/') { const nl = src.indexOf('\n', i); i = nl < 0 ? src.length : nl; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i + 1; }
  }
  assert.fail('unclosed block');
}

const chips = [
  ['speed', 'chSpeedBtn.addEventListener("click", function ()'],
  ['quality', 'chQualBtn.addEventListener("click", function ()'],
  ['volume', 'chVolBtn.addEventListener("click", function ()'],
  ['captions', 'chCcBtn.addEventListener("click", function ()']
];

for (const chip of chips) {
  const start = html.indexOf(chip[1]);
  assert.ok(start > 0, 'the ' + chip[0] + ' chip handler is where this test expects it');
  const body = html.slice(html.indexOf('{', start), closeOf(html, start));
  assert.ok(/filter\(function \(k\) \{ return k !== n && !ch\w+Find\(k\); \}\)/.test(body), 'the ' + chip[0] + ' chip works out which channels the save dropped');
  assert.ok(/forEach\(function \(k\) \{ toast\(T\("Channel \w+ forgotten for \{c\}\."\)/.test(body), 'and names each one');
  assert.ok(/Some did not fit - saved channels stop at /.test(body) && /CHAN_CAP/.test(body), 'and says why, off the page cap');
}

console.log('PASS all four per-channel chips name what the 30-cap dropped (' + chips.length + ' chips)');
