// Round 11017 (worker 11): every per-channel chip's "remembered" sentence asks the store first.
//
// The four chips - speed, quality, volume, captions - each save a value for the channel and then say "remembered for {c}". Round
// 11005 taught all four to ask whether the store kept the value, because vpMergeSave467 puts the store back to what the device
// holds when a write is refused, so "a row for this channel exists" proved nothing. The four copies are separate handlers and had
// drifted apart once already; this pin holds them together, so a fifth chip or an edit to one has to ask the same question.
//
// Mutation check: take chKept11005 out of any one handler and this goes red.
const assert = require('node:assert/strict');

const html = require('./page-source.cjs')();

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

// Every "remembered for {c}" sentence in the page has to be inside a chip handler that asks what the store kept.
const remembered = [];
let from = 0;
while (true) {
  const at = html.indexOf(' remembered for {c}.', from);
  if (at < 0) break;
  remembered.push(at);
  from = at + 1;
}
assert.ok(remembered.length >= 4, 'the four chips say a value was remembered, and this found ' + remembered.length);

for (const chip of chips) {
  const start = html.indexOf(chip[1]);
  assert.ok(start > 0, 'the ' + chip[0] + ' chip handler is where this test expects it');
  const body = html.slice(html.indexOf('{', start), closeOf(html, start));
  assert.ok(/chKept11005\(/.test(body), 'the ' + chip[0] + ' chip asks what the store kept before it says the value was remembered');
  assert.ok(/chNotKept11005\(\)/.test(body), 'and speaks the storage warning when it did not');
}

// No "remembered" sentence may sit outside a chip that asks. Row definitions carry the same words in Hindi and Gujarati, so
// they are skipped by their shape - a row is a key and a two-language array on one line.
for (const at of remembered) {
  const before = html.slice(Math.max(0, at - 220), at);
  if (/:\s*\["/.test(before)) continue;
  const owner = chips.find(function (c) {
    const start = html.indexOf(c[1]);
    if (start < 0) return false;
    return at > start && at < closeOf(html, start);
  });
  assert.ok(owner, 'every "remembered" sentence in code belongs to a chip that asked the store: ' + html.slice(at - 60, at + 20).trim());
}

console.log('PASS all four per-channel chips ask the store before they say the value was remembered');
