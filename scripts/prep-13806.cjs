// Round 13806 (playlists lane, tooling): the derived-prep rule, beside the missing-site rule it belongs with. Docs only.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/derive';
const root = path.resolve(process.argv[2] || '.');
const TITLE = '## A prep derived from another round\'s prep carries its predecessor\'s paths (2026-12-24)';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13806.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13806-a-derived-prep-carries-its-predecessors-paths.test.cjs'));

const notePath = path.join(root, 'docs', 'lane-notes', 'launching.md');
let note = fs.readFileSync(notePath, 'utf8');
if (note.indexOf(TITLE) < 0) {
  const SECTION = '\n' + TITLE + '\n\n' +
'The sibling of the missing-site rule, from round 13805. That round\'s prep was written by copying 13799\'s and changing the\n' +
'cut list, and the copy still pointed at 13799\'s directory for the guard it installs. The landing refused on the round\'s own\n' +
'test - and the guard that failed belonged to 13799, not 13805, which is the symptom worth recognising: a round\'s own test\n' +
'failing on an assertion that round never wrote.\n\n' +
'The rule: a prep derived from another round\'s prep must re-point every path in it - its own directory, its guard, its module,\n' +
'its note, its index row - and the round\'s own guard is what catches a path nobody re-pointed. Re-point every path, then read\n' +
'the prep once for the names of the round it came from; a grep for the old number in the new prep is the whole check.\n';
  fs.writeFileSync(notePath, note.replace(/\s*$/, '\n') + SECTION);
  console.log('prep: appended the derived-prep rule to docs/lane-notes/launching.md');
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
let t2 = fs.readFileSync(idx, 'utf8');
const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
const tm = t2.match(/The rows above sum to (\d+) sections/);
if (!tm) throw new Error('the lane-notes index carries no total sentence');
if (Number(tm[1]) !== sum) {
  t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections');
  fs.writeFileSync(idx, t2);
  console.log('prep: the index total now says ' + sum);
}

const files = ['docs/lane-notes/launching.md', 'docs/lane-notes.md', 'scripts/prep-13806.cjs',
  'tests/round13806-a-derived-prep-carries-its-predecessors-paths.test.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13806.py', head].concat(files),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13806.py');
