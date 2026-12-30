// Guard: the storage lane's notes carry the measured table of what a wrong-shape value does to each store.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'w3.md'), 'utf8');
const at = note.indexOf('## Round 14743 (w3-storage): what a wrong-shape value does to each store');
assert.ok(at > 0, 'the notes carry the measured store-damage section');
// Round 16631 (w4): the section ends where the next round's notes begin. This guard used to read from its own heading to the
// end of the file, so every table a later round appended was counted as one of the store's rows - 24 rows became 45 when
// round 14831 added the writer table below - and the guard went red on a note that still carried the table it asks for.
const _rest = note.slice(at + 1);
const _next = _rest.indexOf('\n## ');
const section = _next >= 0 ? note.slice(at, at + 1 + _next) : note.slice(at);
const row = (key) => section.split('\n').find((l) => l.indexOf('| `' + key + '`') === 0) || '';
assert.ok(/fresh page per store/.test(section), 'the section says how it was measured, one fresh page per store');
for (const key of ["vp-chapters.v1", "vp-suboff.v1", "vp-lpview.v1", "vp-lock288.v1", "vp-restorepoints.v1", "vp-activity.v1"]) {
  assert.ok(row(key).indexOf('vp-corrupt-' + key) > 0, 'the table says ' + key + ' keeps a copy of the bytes');
}
for (const key of ["vp-lphist.v1"]) {
  assert.ok(/no copy and no sentence/.test(row(key)), 'the table says ' + key + ' emptied in silence, and names the round that fixed it');
}
for (const key of ["vp-dl-hist", "vp-search-hist.v1", "vp-media-shelf346.v1", "vp-media-progress347.v1", "vp-media-collections349.v1", "vp-archive388.v1", "vp-notes.v1", "vp-marks.v1", "vp-lp-pos.v1", "vp-saved-searches.v1", "vp-vnotes.v1", "vp-bin.v1", "vp-frames.v1", "vp-profiles.v1", "vp-errlog.v1", "vp-lyrics.v1", "vp-hot288.v1"]) {
  assert.ok(/left exactly as it was/.test(row(key)), 'the table says ' + key + ' is left alone');
}
const tables = section.split('\n').filter((l) => l.indexOf('| `') === 0);
assert.equal(tables.length, 24, 'every store that was measured has its own row - ' + tables.length + ' in this section');
// and the section really is the store table, not a neighbour that happens to sit between two headings
assert.ok(/\| store \|/.test(section) || /how it was measured/i.test(section), 'the bounded section is the store-damage note');
console.log('PASS the lane notes carry the measured store-damage table: what keeps a copy, what emptied in silence, and what is left alone');
