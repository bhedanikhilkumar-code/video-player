// The plan-card family (round PENDING): Mix, Tag, Today's plan and Woven playlists all replace the queue and offer Undo.
// Their undos wrote the queue snapshot back, written inline in one-line handlers, so anything another tab queued since was
// thrown away. They now record what they put in and restore through the replace-family helper. This is a count pin; no guard
// drives one of these four - the note says so.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const bundles = fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f)).sort();
const src = bundles.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
const captures = (src.match(/var replX\d+ = vpAddedSincePEND\(snap\)/g) || []).length;
const undos = (src.match(/vpReplaceUndo12414\(snap, sp, sa, replX\d+\)/g) || []).length;
assert.equal(captures, 4, 'four plan-card sites record what they put in: ' + captures);
assert.equal(undos, 4, 'four plan-card undos restore through the replace helper: ' + undos);
assert.ok(!/function\(\)\{lib\.queue=snap;qPos=sp;qAfter=sa;/.test(src),
  'no plan-card undo writes the queue snapshot back any more');
console.log('plan-card replace undos: ' + undos + ' sites');
