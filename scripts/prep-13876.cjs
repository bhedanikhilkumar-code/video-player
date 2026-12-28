// Round 13876 (playlists lane, tooling): a copied prep re-points its files list, not only its paths. Docs only,
// prose under the guard section, so docs/lane-notes.md is untouched and this round's file set stays disjoint from an app round.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/decl';
const root = path.resolve(process.argv[2] || '.');
const MARK = '## A copied prep re-points its files list';


fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13876.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13876-a-copied-prep-re-points-its-files-list.test.cjs'));

const notePath = path.join(root, 'docs', 'lane-notes', 'launching.md');
let note = fs.readFileSync(notePath, 'utf8');
if (note.indexOf(MARK) < 0) {
  const PARA = '**' + MARK + ', not only its paths.** A prep copied from another round keeps that round\'s declaration\n' +
'list, and re-pointing the paths does not re-point it. Round 13845\'s prep was copied from 13848\'s with every path changed and\n' +
'a --files list still naming three files, while the note it appends raises the playlists row and the index total. The landing\n' +
'refused twice on a tree that was right, reporting 105 sections against an index that said 105.\n\n' +
'The symptom worth recognising is a refusal that reports a number already matching. The proof is one command - the base\'s\n' +
'section count, the base\'s row, the files list - and here it showed the index was never declared, so a tree with 105 sections\n' +
'was compared against a committed 104. It was not the check: the same tree passed `--dry-run` the moment docs/lane-notes.md\n' +
'joined the list. A copied prep re-points every path and every declaration, and the round\'s own `--dry-run` shows the list\n' +
'before a slot is spent on it.\n\n';
  const anchor = note.indexOf('\n## ', note.indexOf('## A prep derived from another round'));
  if (anchor < 0) throw new Error('the section this rule belongs in was not found');
  fs.writeFileSync(notePath, note.slice(0, anchor).replace(/\s*$/, '\n\n') + PARA + note.slice(anchor));
  console.log('prep: appended the declaration rule to docs/lane-notes/launching.md');
}

const idx = path.join(root, 'docs', 'lane-notes.md');
let t = fs.readFileSync(idx, 'utf8');
const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
const m = t.match(/\| \[launching\.md\]\(lane-notes\/launching\.md\) \| (\d+) \|/);
if (!m) throw new Error('the launching row was not found in the lane-notes index');
if (Number(m[1]) !== sections) {
  t = t.replace(m[0], '| [launching.md](lane-notes/launching.md) | ' + sections + ' |');
  fs.writeFileSync(idx, t);
  console.log('prep: the launching row now says ' + sections);
}

const files = ['docs/lane-notes/launching.md', 'scripts/prep-13876.cjs',
  'tests/round13876-a-copied-prep-re-points-its-files-list.test.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13876.py', head].concat(files),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13876.py');
