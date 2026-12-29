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
//
// What it counts, exactly, and what it does not (round 12875, w19): assignments matching /lib\.queue = snap\w*/. A snapshot
// written back under another name - `lib.queue = prevQ` - counts zero, so this number is the size of one naming convention
// and not the size of the family. w19 measured that by adding such a site to a tree at 2: the ratchet held at 2 and printed
// ok. Do not quote the number as the family's size, and do not widen the pattern to a bare identifier on the right-hand
// side either - measured on the same tree, that reads 13, eleven of them honest local derivations (lib.queue = out after a
// merge, lib.queue = keep after a filter). The family's real evidence is behavioural, one undo at a time with a queue
// another tab has written to.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

// The number measured on main when this landed. Lower it in the round that removes a site; never raise it.
// Round 11240 lowered this from 54 to 50: three reorder chips (round 11228) and "Keep next 10" stopped writing the
// snapshot back. Lower it in the round that removes a site; never raise it.
const RATCHET = 2;  // round 12425: a refused-write rollback and a cross-list move are left, both named in the note
// Round 12839 (queue lane) corrected the count without changing it:
// the ratchet counts the ASSIGNMENT by name, and this tree already carried a third snapshot-restore undo it could not
// see - the snapshot card's Restore undo, which writes `prevQ` back (2 counted, at least 3 present). Counting a bare
// identifier on the right-hand side is not the fix either: 13 sites match, 11 of them honest derivations after a merge
// or a filter. The property is what matters and it now holds centrally: saveLibInner merges the store's lists with
// this tab's base and its current list on every save (round 7472), so a snapshot assignment cannot overwrite a row
// another tab wrote in between. tests/round12839-the-queue-undo-keeps-another-tabs-row.browser.cjs drives that property
// on the snapshot-restore undo - act, write a foreign row into the store as another tab would, press Undo, require the
// row to survive - and it goes red the moment the merge is removed. A new site cannot reintroduce the loss by choosing
// another name, and it will not raise this number: drive the undo instead of counting the name.

const code = html.replace(/\/\/[^\n]*/g, '');  // round 12425: count code, not comments
const sites = [...code.matchAll(/lib\.queue = snap\w*/g)].map((m) => m[0]);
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
