// Pin (round PENDING): the two clear controls mean different things and must stay different.
//
// The queue options row's Clear queue (#qClearBtn273) empties the waiting list and keeps the row that is playing, when that
// row is in the queue: it computes a keep row and ends with `lib.queue = keep ? [keep] : []`. The library's Clear queue
// (#clearQueueBtn) is a library-wide reset: it empties everything and keeps nothing, playing row included.
//
// Reading, recorded so the next lane does not reopen it: after the library clear with a video playing, the queue panel says
// "Queue is empty. Add links with Add to queue." That is true - the waiting queue is empty and the video plays from outside
// it - so it is not a lie and not a round.
//
// This pin is a rule, not a driven check: it reads the two handlers' shape. It fails if either control is changed to behave
// like the other.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f)).sort();
assert.equal(bundle.length, 1, 'exactly one app bundle names itself: ' + JSON.stringify(bundle));
const src = fs.readFileSync(path.join(root, bundle[0]), 'utf8');

// Round 14797 (w5): this read 1400 characters from the marker, and the library Clear's handler grew past that - its
// `lib.queue = [];` sits 1511 characters in - so the pin failed on "the library Clear still empties the whole queue" while
// the line was still there, unchanged. The handler is read by its own braces now, so a handler that grows is still read
// whole and the rule is still the rule: the two controls must not come to mean the same thing.
const handler = (marker) => {
  const at = src.indexOf(marker);
  assert.ok(at >= 0, 'the bundle still has ' + marker);
  const open = src.indexOf('{', at);
  assert.ok(open >= 0, 'the handler after ' + marker + ' has a body');
  let depth = 0, i = open;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) break; }
  }
  return src.slice(at, i + 1);
};

const optionsRow = handler('qClearBtn273.addEventListener("click"');
assert.match(optionsRow, /var keep = \(qPos >= 0 && qPos < lib\.queue\.length/,
  'the queue options row Clear still works out which row is playing, so it can keep it');
assert.match(optionsRow, /lib\.queue = keep \? \[keep\] : \[\];/,
  'the queue options row Clear still keeps the playing row when it can');

const library = handler('clearQueueBtn.addEventListener("click"');
assert.match(library, /lib\.queue = \[\];/,
  'the library Clear still empties the whole queue');
assert.ok(!/keep \? \[keep\]/.test(library),
  'the library Clear must not start keeping the playing row - it is a library-wide reset, and two controls with the same ' +
  'meaning is the change this pin exists to stop');

console.log('the two clear controls keep their own meaning');
