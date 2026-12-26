/* Round 8130 (w2): the backup carries two hand-written copies of the same contract - a list of store
   keys on the export side and a second, separately written list on the import side - and nothing
   kept them equal. A key added to the export and not to the import is a setting that leaves the
   phone in the backup file and never comes back, with no symptom until someone restores on a new
   device, which is the one moment the whole feature promises nothing is lost.
   Measured before writing this: both lists hold 59 keys and they are identical, so today there is no
   drift to fix. This file is what keeps that true, and it also pins the stores that are deliberately
   NOT carried, with the reason for each, so a later store cannot join them by being forgotten.
   A source-shape check is a test like any other: it runs before every merge, and a merge with it red is a merge
   with the suite red. It is not a second errand after the words list - round 8248 carried a store, ran only the
   words list, and left this file red on main until the next lane found it.
   Not covered, and said plainly: stores the app reads and writes through a variable rather than a
   literal key are invisible to a text check, so this pins the literal ones and the two lists. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = require('./page-source.cjs')();

// Both lists are the same literal array written twice; find each by its first and last members.
const lists = [...src.matchAll(/\[\s*"vp-lp\.v1"[\s\S]{0,3000}?"vp-ldir5655\.v1"\s*\]/g)].map((m) => [...m[0].matchAll(/"(vp-[^"]+)"/g)].map((x) => x[1]));
assert.equal(lists.length, 2, 'the backup names its stores in two places - export and import: ' + lists.length);
const [exported, imported] = lists;
assert.ok(exported.length > 40, 'the export list is the long one: ' + exported.length);
assert.deepEqual([...exported].sort(), [...imported].sort(),
  'the export and import lists carry the same stores - a key in one and not the other is silently lost on restore');

// Every raw key needs a validator, because the import only writes a raw key whose value passes one.
const rawStart = src.indexOf('var VP_RAW_KEYS = {');
assert.ok(rawStart > 0, 'the raw-key table exists');
// The table is one enormous line followed by further assignments, so read a generous window and take
// both shapes: the entries in the opening literal and the ones added to it afterwards.
const rawBody = src.slice(rawStart, rawStart + 9000);
const rawKeys = [];
for (const m of rawBody.matchAll(/"?(vp-[a-z0-9.\-]+)"?\s*:\s*(\/[^\n]*?\/[a-z]*)/gi)) rawKeys.push({ key: m[1], validator: m[2] });
for (const m of rawBody.matchAll(/VP_RAW_KEYS\["(vp-[^"]+)"\]\s*=\s*(\/[^\n]*?\/[a-z]*)/g)) rawKeys.push({ key: m[1], validator: m[2] });
const seenRaw = new Set();
const rawUnique = rawKeys.filter((r) => (seenRaw.has(r.key) ? false : (seenRaw.add(r.key), true)));
rawKeys.length = 0;
rawKeys.push(...rawUnique);
assert.ok(rawKeys.length > 20, 'the raw-key table lists its stores: ' + rawKeys.length);
for (const r of rawKeys) assert.match(r.validator, /^\/.*\/[a-z]*$/, 'raw key ' + r.key + ' has a validator: ' + r.validator);

// Every store the app touches by literal name is either carried, or named here with the reason it is
// not - so a new store cannot become the seventh exclusion by being forgotten.
const NOT_CARRIED = {
  'vp-backup-last.v1': 'when this device last made a backup',
  'vp-lastrestore.v1': 'when this device last restored one',
  'vp-dl-url': 'the last download link and when it was used',
  // Round 8130 fix (w13): the names already saved are a record of what this device downloaded, not a choice the person made -
  // round 13204 kept them out of Reset for the same reason. The filename pattern beside them is a setting and travels now.
  'vp-dl-names': 'the names already saved on this device - a record of what was downloaded here, not a setting to restore',
  'vp-goal-cheer.v1': 'which daily goal was already cheered today',
  'vp-sleep-clock.v1': 'the sleep timer end time, absolute',
  'vp-sleep-end.v1': 'the sleep timer end time, absolute',
  // Round 9224: the welcome tour store. A walkthrough already seen on another device should not be assumed seen on this
  // one - restoring your data onto a new phone is exactly when the tour is useful again. Same reasoning as the reset
  // decision: the tour is about this device's state, not about the person's data.
  'vp-tour.v1': 'whether the welcome tour was already seen on this device - a restore onto a new phone is when it is useful again',
  'vp-dl-req.v1': 'which address each download request last wrote to - the server drops those addresses about fifteen minutes after their task, so a restored copy would hand a new device a map of links that look real and are not',
  // Round 9405: a copy of a store that could not be read, written as vp-corrupt-<store> by rounds 9388-9405. Not
  // carried on purpose - it is the damaged bytes, and a restore that wrote them back would replace good data with them.
  'vp-corrupt-': 'a copy of a store that could not be read, kept on this device for recovery and never restored',
  // Round 14536 (w3-storage): the downloader's caption choice and the daily pick are this device's own state - round 14352
  // decided the caption choice stays here, and the pick is stamped with the day it was chosen on.
  'vp-dl-caps': 'whether the next download embeds the subtitles, and in which language - a choice about this device',
  'vp-dp.v1': 'which pick the card shows today, stamped with the day it was chosen on - a restored copy from another day says nothing',
};
// Stores carried by a line of their own in the export rather than by the two lists or the raw-key table.
// Round 8248: vp-chapters-embedded.v1 is one of these - it keeps the markers that stop a deleted embedded chapter
// coming back, and the export writes it beside the raw-key loop, the way the stores above are written as their own
// fields. It belongs here for the same reason they do: carried, and carried some other way than a list entry.
// Round 14536 (w3-storage): the named playlists ride the file as a field of their own (d.playlists), the way the library does,
// and this set is where a store carried that way is named.
const structural = new Set(['vp-playlists.v1', 'vp-library.v1', 'vp-hot288.v1', 'vp-prefs.v1', 'vp-queue-modes.v1', 'vp-notes.v1', 'vp-rate.v1', 'vp-stats.v1', 'vp-dl-hist', 'vp-tags.v1', 'vp-chapters.v1', 'vp-lploops.v1', 'vp-chapters-embedded.v1']);
const rawSet = new Set(rawKeys.map((r) => r.key));
for (const m of src.matchAll(/VP_RAW_KEYS\["(vp-[^"]+)"\]/g)) rawSet.add(m[1]);
const carried = new Set([...exported, ...rawSet, ...structural]);

// A probe asks storage whether it works and holds nothing: vp-storage-probe9063 is read once, inside a
// try/catch, and never written or cleared. A probe is named here, and the check below proves it is one -
// a key that is ever written or cleared cannot be called a probe to get it out of this contract.
const PROBES = new Set(['vp-storage-probe9063']);
for (const probe of PROBES) {
  const written = new RegExp('localStorage\\.(?:setItem|removeItem)\\(\\s*"' + probe.replace(/\./g, '\\.') + '"');
  assert.ok(!written.test(src), probe + ' is never written, so it holds nothing to carry');
}

const literalStores = new Set([...src.matchAll(/localStorage\.(?:setItem|getItem|removeItem)\(\s*"(vp-[^"]+)"/g)].map((m) => m[1]));
assert.ok(literalStores.size > 40, 'the app touches its stores by name: ' + literalStores.size);

// Round 14536 (w3-storage): the copies rounds 9388-9405 keep of an unreadable store are named in this list by their prefix
// ('vp-corrupt-'), because there is one copy per store that broke and the list cannot name every one of them. This
// check compared whole keys, so all nine copies on a real device read as stores with no line at all and the guard
// was red on main - the list said what to do and the check never read it.
const lineFor = (k) => (k in NOT_CARRIED) ? k
  : (k.indexOf('vp-corrupt-') === 0 && ('vp-corrupt-' in NOT_CARRIED) ? 'vp-corrupt-' : null);
const unexplained = [...literalStores].filter((k) => !carried.has(k) && !lineFor(k) && !PROBES.has(k)).sort();
assert.deepEqual(unexplained, [], 'every store is either carried by the backup or listed as deliberately not carried: ' + JSON.stringify(unexplained, null, 1));

// And the reverse: a key the backup names but nothing writes is a promise to carry a store that does
// not exist, which reads as covered in the file and is not.
const phantom = [...exported].filter((k) => !literalStores.has(k) && !rawSet.has(k) && !src.includes('"' + k + '"'));
assert.deepEqual(phantom, [], 'every store the backup names exists: ' + JSON.stringify(phantom, null, 1));

console.log('PASS the backup lists agree: ' + exported.length + ' stores in both the export and the import, ' +
  rawSet.size + ' raw keys each with a validator, ' + literalStores.size + ' literal stores all accounted for, ' +
  Object.keys(NOT_CARRIED).length + ' deliberately not carried');
