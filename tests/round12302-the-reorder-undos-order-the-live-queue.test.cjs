// The reorder family of queue undos (round PENDING): Mix, Reverse, Sort A-Z, Move to top, Move to end, Play next and the
// five length/rating/plays/channel/upcoming sorts all reorder the queue without removing a row. An Undo there must lay the
// snapshot's order onto the queue as the store has it, so a row another tab queued since is kept - not write the snapshot
// back, which drops it. The length sort is proved by driving it in a browser guard; the five others are proved by this
// rule only, and the lane note says which is which.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f)).sort();
assert.equal(bundle.length, 1, 'exactly one app bundle names itself: ' + JSON.stringify(bundle));
const src = fs.readFileSync(path.join(root, bundle[0]), 'utf8');

const SITES = [
  'Queue sorted: shortest first',
  'Queue sorted: best rated first',
  'Queue sorted: most played first',
  'Queue sorted by channel, A to Z',
  'Upcoming videos mixed',
  'Upcoming queue spread across channels'
];

const broken = [];
for (const label of SITES) {
  const at = src.indexOf('T("' + label + '")');
  assert.ok(at >= 0, 'the bundle still has the ' + label + ' undo: ' + label);
  const window = src.slice(at, at + 900);
  const undo = window.slice(0, window.indexOf('T("Queue') > 0 ? window.length : window.length);
  if (/lib\.queue\s*=\s*snap/.test(undo)) broken.push(label + ' (writes a snapshot back)');
  else if (!/vpOrderedUndoQueue11228\(/.test(undo)) broken.push(label + ' (does not order the live queue)');
}
assert.deepEqual(broken, [],
  'a reorder undo must order the live queue, not restore a snapshot - a snapshot drops a row another tab queued since. ' +
  'Broken: ' + JSON.stringify(broken));
console.log('reorder undos that order the live queue: ' + SITES.length + '/' + SITES.length);
