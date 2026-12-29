// Round 11136 (worker 4, from main through w14). Three things lanes got wrong tonight, written into the desk notes so the
// next lane does not have to be told them: what actually pins a tree to the tip, what a call that dies after the merge line
// leaves behind, and why a round with no bundle still needs a patch module.
//
// A note is only worth a guard if the guard checks the claim rather than the prose, so this reads the sections by number and
// asserts the facts each one carries - the hashes the byte check compares, the git command that finds a half-finished
// landing, and the mkpatch invocation that a doc-plus-test round needs. Rewording a note means updating this test, which is
// the point: the note is the deliverable, not the paragraph.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const doc = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');

const section = (n) => {
  const start = doc.indexOf('\n## ' + n + '. ');
  assert.ok(start >= 0, 'the desk notes have a section ' + n);
  const next = doc.indexOf('\n## ', start + 4);
  return doc.slice(start, next < 0 ? doc.length : next);
};

// 48: the bytes pin the tree, and the marker grep is only valid when the previous round touched the same bundle.
const s48 = section(48);
assert.match(s48, /sha256sum app-1\.<the name index\.html uses>\.js/, 'the byte check hashes the working bundle');
assert.match(s48, /git show HEAD:app-1\.<the same name>\.js \| sha256sum/, 'and compares it with the tip blob, not with a file');
assert.match(s48, /marker grep is a bonus that applies\s+only when the previous round touched the same bundle/,
  'and says plainly when the marker grep proves nothing');
assert.match(s48, /Round 9876 changed `app-3`/, 'with the round that showed it: ' + s48.slice(0, 80));

// 49: a killed call is not a call that did nothing, and the way to find it is git.
const s49 = section(49);
assert.match(s49, /deletes the merged branch and reads the Pages check/, 'the note names what runs after the merge line');
assert.match(s49, /leaves the branch on the remote and the Pages watch unread/, 'and what a kill between them leaves');
assert.match(s49, /git log origin\/main --grep 'Round <n> '/, 'and the command that finds it');
assert.match(s49, /If the commit is there and no\s+merge is, the branch is ready to finish rather than to redo/,
  'and which of the two states means resume rather than redo');

// 50: a doc-plus-test round removes lines, so it needs a module declaring the base hashes.
const s50 = section(50);
assert.match(s50, /"no bundle" is not "no patch"/, 'the note says the thing lanes get wrong');
assert.match(s50, /python3 scripts\/mkpatch\.py \/tmp\/p<round>\.py <base sha> docs\/guard-discipline\.md/,
  'and shows the invocation against the base');
assert.ok(fs.existsSync(path.join(root, 'scripts', 'mkpatch.py')), 'and the script it names exists');

console.log('round11136: the notes say what pins a tree, what a killed landing leaves, and why no bundle is not no patch');
