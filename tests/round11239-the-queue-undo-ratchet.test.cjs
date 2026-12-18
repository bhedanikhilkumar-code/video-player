// Run: node tests/round11239-the-queue-undo-ratchet.test.cjs. No dependencies.
//
// Round 11239 (worker 19): the queue's undos are a family with a known defect and a long tail. An undo that restores the
// queue by assigning a snapshot back (`lib.queue = snap...`) loses whatever another tab wrote between the action and the
// undo - the class rounds 9910-9980, 11105, 11210 and 11212 each fixed at one site. Fifty-four sites still do it, which
// is more than one night of work, so this ratchet holds the line while the tail is worked down: the number may go down
// and may never go up. It prints the count, so every round that lowers it can quote the new figure and a later reader can
// see the direction.
//
// It counts the assignment, not the site's sentence: a fix replaces the assignment (with a filter, an insert, or a
// merge), and a chip that keeps a snapshot variable for another purpose is not what this measures.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

// The number measured on main when this landed. Lower it in the round that removes a site; never raise it.
// Round 11240 lowered this from 54 to 50: three reorder chips (round 11228) and "Keep next 10" stopped writing the
// snapshot back. Lower it in the round that removes a site; never raise it.
const RATCHET = 7;  // round 12414: the replace-the-queue family stopped writing snapshots back  // round 12309: ten add undos stopped writing the snapshot back  // round 12306: seven removal undos stopped writing the snapshot back  // round 12302: six reorder undos stopped writing the snapshot back  // round 12204: Move to top stopped writing the snapshot back  // round 11794: the pick bar's Remove stopped writing the snapshot back  // round 11335: Play next stopped writing the snapshot back  // round 11333: Keep only picked stopped writing the snapshot back  // round 11293: Move to end stopped writing the snapshot back  // round 11245: the Clear queue undo stopped writing the snapshot back

const sites = [...html.matchAll(/lib\.queue = snap\w*/g)].map((m) => m[0]);
const by = {};
sites.forEach((s) => { by[s] = (by[s] || 0) + 1; });
const named = Object.keys(by).sort((a, b) => by[b] - by[a]).map((k) => by[k] + ' x ' + k).join(', ');

console.log('queue undos that restore the queue by assigning a snapshot: ' + sites.length + ' (ratchet ' + RATCHET + ')');
if (sites.length) console.log('  ' + named);

assert.ok(sites.length > 0, 'the ratchet found no sites at all, so it is reading the wrong page: a count of zero is the '
  + 'instrument failing, not the family finished - check page-source.cjs and the pattern before lowering this to 0');
assert.equal(sites.length, RATCHET,
  'the queue undo ratchet must be lowered in the round that removes a site and raised never - this tree has ' + sites.length + ' and the ratchet says ' + RATCHET + ' (' + named + '). '
  + 'An undo that writes a snapshot back loses a row another tab wrote in between - rounds 9910-9980, 11105, 11210 and '
  + '11212 are the shapes: filter for an add, re-insert for a removal, merge for a reorder.');
console.log('round11239 ok');
