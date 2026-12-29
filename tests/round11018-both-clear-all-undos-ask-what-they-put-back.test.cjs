// Round 11018 (worker 11): every per-channel clear-all Undo asks what it put back, not whether the channel exists.
//
// The speed and quality chips both offer "Forgot N channel ..." with an Undo. Round 10021 taught them to ask whether the restore
// landed; round 11006 taught them that a channel the person set again inside the toast window answers "it exists" with their own
// value, so the question had to be what the store holds for the channels this Undo wrote. The two copies are separate handlers;
// this pin holds them together, so a third clear-all Undo has to record what was missing, ask the store for those values and hold
// the sentence through round 8851's gate.
//
// Mutation check: take the missing-set record out of either Undo and this goes red.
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

const clears = [
  ['speed', 'chSpeedClearBtn.addEventListener("click", function ()'],
  ['quality', 'chQualClearBtn.addEventListener("click", function ()']
];

for (const chip of clears) {
  const start = html.indexOf(chip[1]);
  assert.ok(start > 0, 'the ' + chip[0] + ' clear-all is where this test expects it');
  const body = html.slice(html.indexOf('{', start), closeOf(html, start));
  assert.ok(/var gone11006 = /.test(body), 'the ' + chip[0] + ' clear-all records what is missing before it writes');
  assert.ok(/gone11006\.every\(/.test(body), 'and asks the store to hold each of those channels at the value it wrote');
  assert.ok(/__vpUndoWriteRefused8851/.test(body), 'and holds the done sentence through the refusal gate');
  assert.ok(/if \(gone11006\.length\)/.test(body), 'and warns only when something it wrote did not come back');
}

console.log('PASS both per-channel clear-all Undos ask what they put back (' + clears.length + ' paths)');
