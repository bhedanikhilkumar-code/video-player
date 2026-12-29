// Round 12447 (w16): #queueModeMsg is a role="status" line inside the library card. A sentence written into it while the
// card is closed goes into a display:none subtree: nothing is announced and nothing appears. Three separate rounds have
// now found a path doing exactly that (12435 for the queue's refusals, 12447 for the up-next cancel, and the playback
// events below), so this guard stops the family at the source: it walks every write to that element in the shipped
// bundle and requires each one either to go through the sayQueueLine12435 helper or to carry a named reason here.
//
// A write is allowed with a reason when it only ever happens with the card open, or when it is a state line that is
// repainted on render rather than an announcement of a change.
// Run: node tests/round12447-every-write-to-the-queue-line-is-routed-or-named.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

const ALLOWED = [
  // the stop-after toggle and its repaint both live inside the library card's tools row
  { sig: 'stopAfter ? T("Stop after this track")', reason: 'the stop-after chip is in the library card; it cannot be pressed with the card closed' },
  { sig: 'T("Queue order updated.")', reason: 'written by the drag grip on a queue row, which only exists while the card is open' },
  { sig: 'T(queueModes.shuffle ? "on" : "off")', reason: 'a state line repainted on every render and language change, not an announcement; the shuffle and repeat toggles carry aria-pressed' },
];

const page = fs.readFileSync('index.html', 'utf8');
const m = /src="(app-1\.[0-9a-f]{10}\.js)"/.exec(page);
assert.ok(m, 'the page names no app-1 bundle');
const bundle = m[1];
const src = fs.readFileSync(bundle, 'utf8');

function enclosingFunction(off) {
  const before = src.slice(Math.max(0, off - 4000), off);
  const all = [...before.matchAll(/function\s+([\w$]+)\s*\(/g)];
  return all.length ? all[all.length - 1][1] : '(top level)';
}

const writes = [];
for (const hit of src.matchAll(/queueModeMsg/g)) {
  const off = hit.index;
  const after = src.slice(off, off + 140);
  const isWrite = /\.\s*(textContent|innerHTML|innerText)\s*=/.test(after) || /\.\s*textContent\s*=/.test(src.slice(Math.max(0, off - 60), off));
  if (!isWrite) continue;
  const window = src.slice(Math.max(0, off - 60), off + 140);
  writes.push({ off, fn: enclosingFunction(off), window });
}

const routed = writes.filter((w) => w.fn === 'sayQueueLine12435');
const allowed = writes.filter((w) => w.fn !== 'sayQueueLine12435' && ALLOWED.some((a) => w.window.includes(a.sig)));
const unrouted = writes.filter((w) => !routed.includes(w) && !allowed.includes(w));

console.log('writes to #queueModeMsg: ' + writes.length + ' (through the helper: ' + routed.length + ', named: ' + allowed.length + ', unrouted: ' + unrouted.length + ')');
for (const w of unrouted) console.log('  UNROUTED in ' + w.fn + ': ' + w.window.replace(/\s+/g, ' ').slice(0, 150));

assert.equal(
  unrouted.length, 0,
  'every sentence written to the queue status line goes through the helper or carries a reason (' + unrouted.length + ' do not)'
);
