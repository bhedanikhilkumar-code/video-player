// Round 16131 (w19): a merge's package.json does not say which round published the version.
//
// Three merges in a row can carry the same version because a round that declares none inherits its base's. The rule that
// tells them apart - only the merge that CHANGES package.json against its own first parent owns the version - is written
// into docs/lane-notes.md, and this guard holds both halves: the notes carry it with the cross-link to
// rounds/needs-tag.md, and the rule itself is true of this repository's own history, not just of the sentence.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const NOTES = path.join(ROOT, 'docs', 'lane-notes.md');

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
}

function versionAt(sha) {
  try { return JSON.parse(git(['show', sha + ':package.json'])).version; } catch (e) { return null; }
}

test('the lane notes carry the rule and point at the needs-tag method note', () => {
  const text = fs.readFileSync(NOTES, 'utf8');
  assert.match(text, /## A merge's version is not its round's version/, 'the section is there');
  assert.match(text, /git diff <first-parent> <merge> -- package\.json/, 'and it names the check, not only the conclusion');
  assert.match(text, /rounds\/needs-tag\.md/, 'and it cross-links the method note that decides when a row is written');
});

test('the rule is true of this history: a merge owns the version only when it changed package.json', () => {
  const merges = git(['log', 'origin/main', '--merges', '-n', '12', '--format=%H']).split('\n').filter(Boolean);
  assert.ok(merges.length >= 6, 'premise: there is history to test the rule on');
  let checked = 0;
  for (const merge of merges) {
    const parent = git(['rev-parse', merge + '^1']);
    const mine = versionAt(merge);
    const theirs = versionAt(parent);
    if (!mine || !theirs) continue;
    const diff = git(['diff', parent, merge, '--', 'package.json']);
    const changed = diff !== '';
    checked += 1;
    assert.equal(changed, mine !== theirs,
      'on ' + merge.slice(0, 9) + ': the file changed exactly when the version changed (' + theirs + ' -> ' + mine + ')');
  }
  assert.ok(checked >= 6, 'the rule was exercised on at least six merges, saw ' + checked);
});
