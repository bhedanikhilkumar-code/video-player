// Round 11020 (worker 11): every per-channel apply path puts the previous value back for a channel with no entry.
//
// A channel's remembered speed, volume or captions apply by writing the global preference, so the next video from a channel with
// no entry would keep them while the chip on that channel reads "off". Rounds 9836, 9837 and 9838 gave each chip a remembered
// previous value and a restore with a sentence; 11012 taught two of them not to mark the video applied before that check. The
// three copies are separate functions; this pin holds them together, so a fourth store or an edit to one keeps the restore.
//
// Mutation check: take the restore branch out of any one apply function and this goes red.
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
function decl(marker) {
  const at = html.indexOf(marker);
  assert.ok(at > 0, 'expected to find ' + marker);
  return html.slice(at, closeOf(html, at));
}

const applies = [
  ['speed', '  function chSpeedApply(id) {', 'No saved speed for {c}.', 'chSpeedPrev', 'speed'],
  ['volume', '  function chVolApply(id) {', 'no saved volume for {c}.', 'chVolPrev', 'volume'],
  ['captions', '  function chCcApply(id) {', 'no saved captions for {c}.', 'chCcPrev', 'cc']
];

for (const chip of applies) {
  const body = decl(chip[1]);
  assert.ok(/Prev/.test(body), 'the ' + chip[0] + ' chip remembers the value it replaced');
  assert.ok(/if \(!k\)/.test(body), 'and handles a channel with no entry');
  assert.ok(body.toLowerCase().indexOf(chip[2].toLowerCase()) >= 0, 'and says the previous value is back: ' + chip[2]);
  assert.ok(/toast\(/.test(body), 'and says it');
  // The restore has to be conditioned on the previous value differing from what is in effect now, which is the line that
  // decides whether anything is put back at all.
  assert.ok(new RegExp('(===|!==)\\s*' + chip[3]).test(body), 'and restores only while nothing has moved it since: ' + chip[3]);
  assert.ok(new RegExp(chip[3] + '\\s*!=').test(body), 'and keeps the previous value it compares against: ' + chip[3]);
  // Round 12823 (w19): every assertion above reads the shape of the branch and none of them reads what it writes, so
  // `prefs.speed = prefs.speed` - the smallest possible lie - kept all of them green while the chip said "Speed back to
  // 1.5x" over a store that never moved. The restore has to write the value the sentence names, and save it.
  const branchAt = body.indexOf('if (!k)');
  assert.ok(branchAt >= 0, 'the ' + chip[0] + ' chip handles a channel with no entry');
  const branch = body.slice(branchAt, closeOf(body, branchAt));
  assert.ok(new RegExp('prefs\\.' + chip[4] + '\\s*=\\s*back\\s*;').test(branch),
    'the ' + chip[0] + ' restore writes the previous value back into prefs.' + chip[4] + ', not into itself: ' + branch.slice(0, 240));
  assert.ok(/savePrefs\(\)/.test(branch), 'and saves it, so the device holds what the sentence names');
}

console.log('PASS all three per-channel apply paths restore the previous value (' + applies.length + ' chips)');
