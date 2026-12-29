// Round 11016 (worker 11): every channel Undo asks the store before it says the channel is restored.
//
// Two paths offer the same Undo - the chip row's remove and the star's remove on the info card - and each has to read what the
// save returned, take the channel back off the card when the device refuses, and hold the done sentence through round 8851's
// gate. Rounds 10090 and 10091 asked the list-cap question, 11010 and 11011 asked the write question; the two copies drifted
// apart twice tonight, so this pin holds them together: a third Undo, or an edit to either, has to keep the same shape.
//
// Mutation check: drop the save check from either Undo and this goes red.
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

const marker = 'toastUndo(T("Channel removed"), function () {';
let from = 0;
const found = [];
while (true) {
  const at = html.indexOf(marker, from);
  if (at < 0) break;
  const body = html.slice(html.indexOf('{', at), closeOf(html, at));
  found.push(body);
  from = at + marker.length;
}

assert.ok(found.length >= 2, 'both removes offer the same Undo, and this found ' + found.length);
for (const body of found) {
  assert.ok(/vpChansSave\(\)\s*===\s*false/.test(body), 'the Undo reads what the save said before it calls the channel restored');
  assert.ok(/__vpUndoWriteRefused8851/.test(body), 'and holds the done sentence through the refusal gate');
  assert.ok(/stop at /.test(body) && /CHAN_CAP/.test(body), 'and still says why when the list is full, off the page cap');
  // Round 12899 (w19): the three checks above prove the refusal branch exists, reads the save and holds the sentence. None
  // of them reads whether the channel is taken back off the card, which is the other half of the same promise: drop the
  // splice out of one copy and that Undo leaves the channel on the card over a store that refused it, while this pin
  // still passes. round11010 goes red on that mutation for the chip row's copy; nothing here would, and the star's copy
  // has only round11011.
  assert.ok(/vpChans\.(splice|pop)\(/.test(body),
    'a refused restore takes the channel back off the card: ' + body.slice(0, 240));
}

console.log('PASS both channel Undos read the save and gate the sentence (' + found.length + ' paths)');
