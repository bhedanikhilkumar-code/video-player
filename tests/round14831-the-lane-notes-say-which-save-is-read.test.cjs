// Guard: the storage lane's notes carry the table of which save answers its verdict and who reads it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'w3.md'), 'utf8');
const at = note.indexOf('## Round 14831 (w3-storage): which save answers its verdict');
assert.ok(at > 0, 'the notes carry the save-audit section');
const section = note.slice(at);
const row = (name) => section.split('\n').find((l) => l.indexOf('| `' + name + '`') === 0) || '';
for (const name of ["marksSave", "notesSave", "saveArch388", "saveLibInner", "savePlaylistsInner", "savePrefs", "vpChansSave", "lyricsSave", "lyrSyncSave", "restoreSave9378", "eqmemSave302", "memSave", "vmemSave301", "impSet3314", "offWrite", "vpSafeSet475", "persist", "save", "paint", "change", "undoVerdict13105"]) {
  assert.ok(row(name).length > 0, 'the table has a row for ' + name);
}
assert.ok(/answers nothing at all/.test(row('restoreSave9378')), 'the table says restoreSave9378 answered nothing, and names the round that fixed it');
assert.ok(/until 14755|14755/.test(row('saveArch388')), 'the table says the archive undo did not read it until 14755');
assert.ok(/never that it was saved/.test(row('savePrefs')), 'the table says the 184 preference sites make no save claim');
const rows = section.split('\n').filter((l) => l.indexOf('| `') === 0);
assert.equal(rows.length, 21, 'every audited save has its own row');
console.log('PASS the lane notes carry the save audit: every save that answers, its store, and who reads the answer');
