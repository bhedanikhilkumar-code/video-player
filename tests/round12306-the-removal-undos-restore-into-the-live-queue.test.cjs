// The removal family (round 12306): seven queue undos remove rows. An Undo there must put the rows the removal took back
// into the queue the store has then, and keep a row another tab queued since - not write the snapshot back, which loses both
// halves. The Clear queue chip is proved by driving it; the other six are proved by this rule only, and the lane note says
// which is which.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f)).sort();
assert.equal(bundle.length, 1, 'exactly one app bundle names itself: ' + JSON.stringify(bundle));
const src = fs.readFileSync(path.join(root, bundle[0]), 'utf8');

const SITES = [
  'Removed the finished video from the queue',
  '1 video removed from the queue.',
  'Queue cleared.',
  'Queue trimmed: long videos removed',
  'Queue trimmed: Shorts removed',
  'Removed.'
];

const broken = [];
for (const label of SITES) {
  const at = src.indexOf('T("' + label + '")');
  assert.ok(at >= 0, 'the bundle still has the ' + label + ' undo');
  const window = src.slice(at, at + 1200);
  if (/lib\.queue\s*=\s*snap/.test(window)) broken.push(label + ' (writes a snapshot back)');
  else if (!/vpRestoreRemoval12306\(/.test(window)) broken.push(label + ' (does not restore into the live queue)');
  // Round 12824 (w19): the two checks above prove the helper is called and read nothing it is handed, so a site that
  // passes -1 instead of the position the rows held still prints 6/6 while the rows come back at the end of the queue.
  // round5619 drives the Shorts trim and never taps Undo, so no other guard looks at this.
  const call = /vpRestoreRemoval12306\(\s*([^)]*)\)/.exec(window);
  assert.ok(call, 'the ' + label + ' undo calls the restore helper');
  const position = (call[1].split(',')[1] || '').trim();
  assert.ok(/^[A-Za-z_$][\w$]*$/.test(position),
    'the ' + label + ' undo restores at the position the rows held, not at a constant: ' + JSON.stringify(position));
}
assert.deepEqual(broken, [],
  'a removal undo must restore the removed rows into the live queue, not write a snapshot back. Broken: ' + JSON.stringify(broken));
console.log('removal undos that restore into the live queue: ' + SITES.length + '/' + SITES.length);
