// Round 9203: every store the code touches is either cleared by Reset to default or kept on purpose.
//
// Reset to default promises settings go back to defaults and says lists, history and stats stay. A store the
// code writes that is in neither list is a store nobody decided about: it survives a reset nobody meant to
// spare, or it is cleared by a list that never knew it existed. Rounds 229, 238, 282, 6013, 8156 and 8212 each
// found one of those by hand. This asks it of the code: list the storage keys the code touches, and require
// each to be in the reset's own list or in the kept list below with the reason it stays.
//
// Round 9663 (w2): the per-file position memory was kept here until round 9660 put it in the reset list -
// its sibling vp-lp.v1 was already cleared and it rides the backup, so a fresh start should not keep it. The
// entry is gone rather than reworded: this file's own rule is that a reason cannot outlive its store.
//
// Read 20 stores outside the reset. One was wrong - the review reminder schedule, a choice the person made -
// and joins the reset. The other 19 are what the person keeps: their library, notes, ratings, tags, photos,
// chapters, archive, downloads and stats, plus four records of actions already taken.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = require('./page-source.cjs')();

const lines = src.split('\n');
const at = lines.findIndex((l) => l.trim().startsWith('var KEYS = ["vp-prefs.v1"'));
assert.ok(at > 0, 'the reset list was found');
let end = at;
while (lines[end].indexOf('];') < 0) end++;
const reset = new Set([...lines.slice(at, end + 1).join('\n').matchAll(/"(vp-[A-Za-z0-9._-]+)"/g)].map((m) => m[1]));
assert.ok(reset.size > 40, 'the reset list was read (' + reset.size + ' stores)');

const touched = new Set();
for (const m of src.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*["'](vp-[A-Za-z0-9._-]+)["']/g)) touched.add(m[1]);
assert.ok(touched.size > 20, 'the stores the code touches were read (' + touched.size + ')');

// What Reset to default leaves alone, and why. An entry whose store is now cleared fails below, so a reason
// cannot outlive the store it was written for.
const KEPT = new Map([
  ['vp-archive388.v1', 'the archive holds what the person put there'],
  ['vp-backup-last.v1', 'when the last backup was made - a record of an action, not a setting'],
  ['vp-chanmap.v1', 'the channel names the person typed'],
  ['vp-bin.v1', 'the recently removed bin holds what the person took out, and Undo reads it back'],
  ['vp-chapters-embedded.v1', 'chapters read back from the media files themselves'],
  ['vp-chapters.v1', 'the chapter lists the person made'],
  // Round 9388: the raw copy of a store that could not be read, kept so a reset is never a silent loss.
  ['vp-corrupt-', 'the raw bytes of a store that could not be read, kept before the reset'],
  // Round 14124 (w3-storage): the damaged archive shelf's copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-archive388.v1', 'the bytes a damaged archive shelf held before its next save replaced them, kept so the archived rows can be got back'],
  // Round 14108 (w3-storage): the damaged last-restore record's copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-lastrestore.v1', 'the bytes a damaged last-restore record held before the next restore replaced them, kept so the record can be got back'],
  // Round 14094 (w3-storage): the damaged prepared-pictures list's copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-pics-prepared.v1', 'the bytes a damaged prepared-pictures list held before the next prepare replaced them, kept so the list can be got back'],
  // Round 14071 (w3-storage): the damaged channel map's copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-chanmap.v1', 'the bytes a damaged channel map held before a rename replaced them, kept so the names can be got back'],
  // Round 14061 (w3-storage): the damaged notes' copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-notes.v1', 'the bytes a damaged notes store held before a note replaced them, kept so the notes can be got back'],
  ['vp-corrupt-vp-media-progress347.v1', 'the bytes a damaged saved-media-positions store held before an import replaced them, kept so the rows can be got back'],
  ['vp-corrupt-vp-media-collections349.v1', 'the bytes a damaged media-collections store held before an import replaced them, kept so the collections can be got back'],
  ['vp-corrupt-vp-chapters.v1', 'the bytes a damaged chapters store held before an import replaced them, kept so the chapters can be got back'],
  ['vp-corrupt-vp-suboff.v1', 'the bytes a damaged vp-suboff.v1 store held before an import replaced them, kept so the rows can be got back'],
  ['vp-corrupt-vp-lpview.v1', 'the bytes a damaged vp-lpview.v1 store held before an import replaced them, kept so the rows can be got back'],
  ['vp-corrupt-vp-lock288.v1', 'the bytes a damaged vp-lock288.v1 store held before an import replaced them, kept so the rows can be got back'],
  ['vp-corrupt-vp-lp-pos.v1', 'the bytes a damaged continue-watching store held before an import replaced them, kept so the positions can be got back'],
  ['vp-corrupt-vp-dl-hist', 'the bytes a damaged downloads history held before an import replaced them, kept so the downloads can be got back'],
  ['vp-corrupt-vp-lphist.v1', 'the bytes a damaged recent-files store held before an import replaced them, kept so the recent files can be got back'],
  // Round 14034 (w3-storage): the damaged tags' copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-tags.v1', 'the bytes a damaged tags store held before a tag replaced them, kept so the tags can be got back'],
  // Round 14025 (w3-storage): the damaged ratings' copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-rate.v1', 'the bytes a damaged ratings store held before a rating replaced them, kept so the ratings can be got back'],
  // Round 14011 (w3-storage): the damaged library's copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-library.v1', 'the bytes a damaged library store held before a save replaced them, kept so the lists and their history can be got back'],
  // Round 13999 (w3-storage): the damaged media shelf's copy is written under its full name, so it is a store of its own.
  ['vp-corrupt-vp-media-shelf346.v1', 'the bytes a damaged media shelf held before the app replaced them, kept so the saved links can be got back'],
  ['vp-dl-hist', 'the download history'],
  ['vp-goal-cheer.v1', 'which goal was already celebrated'],
  ['vp-lastrestore.v1', 'the record of the last restore'],
  ['vp-library.v1', 'the library lists and history'],
  ['vp-playlists.v1', 'the playlists the person made'],
  ['vp-lploops.v1', 'the practice loops the person set on their own files'],
  ['vp-media-shelf346.v1', 'the media files added to the shelf'],
  ['vp-media-progress347.v1', 'where each saved media link stopped - the place the person left it'],
  ['vp-media-collections349.v1', 'the named collections of saved media links the person made'],
  ['vp-lphist.v1', 'the files this device opened, with where each one stopped - the recent files list'],
  ['vp-notes.v1', 'the notes the person wrote'],
  /* Round 15171 (lane queue): the import preview reads the saved searches and the scratch pad to say what a file would
     add, so both stores are now touched by name. Both are what the person made - a search they saved, text they typed -
     the same ground the notes and tags above stand on. */
  ['vp-saved-searches.v1', 'the searches the person saved'],
  ['vp-scratch.v1', 'the scratch pad text the person typed'],
  ['vp-rate.v1', 'the star ratings'],
  /* Round 15181 (lane queue): the import preview reads the restore points to say what a file would add, so the store is
     now touched by name. A restore point is a snapshot the person saved by hand - what they made, not a setting. */
  ['vp-restorepoints.v1', 'the restore points the person saved'],
  ['vp-remind517.v1', 'the reminders already sent'],
  ['vp-sleep-clock.v1', 'the running sleep timer, which ends on its own'],
  ['vp-stats.v1', 'the watch stats'],
  ['vp-tags.v1', 'the tags the person wrote'],
  ['vp-vnotes.v1', 'the timestamped notes on videos'],
  ['vp-vphotos.v1', 'the photos attached to videos'],
  ['vp-dl-names', 'the names already saved, so a new download cannot land on one that differs only by case'],
  ['vp-dl-req.v1', 'which address each download request last wrote to - the server drops those addresses about fifteen minutes after their task, so the map is bookkeeping, not something to keep'],
]);

// A probe asks storage whether it works and holds nothing: vp-storage-probe9063 is read once, inside a
// try/catch, and never written or cleared. Probes are named here, and a key that is ever written or
// cleared cannot be called a probe to get it out of this check.
const PROBES = new Set(['vp-storage-probe9063']);
for (const probe of PROBES) {
  const written = new RegExp('localStorage\\.(?:setItem|removeItem)\\(\\s*"' + probe.replace(/\./g, '\\.') + '"');
  assert.ok(!written.test(src), probe + ' is never written, so it holds nothing to keep or clear');
}

const undecided = [...touched].filter((k) => !reset.has(k) && !KEPT.has(k) && !PROBES.has(k)).sort();
assert.deepEqual(undecided, [], 'every store the code touches is cleared by Reset to default or kept with a reason: ' + undecided.join(', '));

const stale = [...KEPT.keys()].filter((k) => reset.has(k)).sort();
assert.deepEqual(stale, [], 'a kept store that the reset now clears is a reason outliving its store: ' + stale.join(', '));

// The review reminder schedule was the one that was wrong: it is a choice, and the reset clears it now.
assert.ok(reset.has('vp-review.v1'), 'the review reminder schedule is cleared by Reset to default');

// Round 9223: the welcome tour store is a first-visit state, and the owner's rule is that Reset to default puts the
// app back the way it was - so resetting and seeing the walkthrough again is predictable. Kept would have made clearing
// site data by hand the only route back to it.
assert.ok(reset.has('vp-tour.v1'), 'the welcome tour store is cleared by Reset to default, so the tour can be seen again');

console.log('PASS every store the code touches is cleared by the reset or kept with a reason');
