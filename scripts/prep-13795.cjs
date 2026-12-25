// Round 13795 (playlists lane, tooling): the prep-runs-twice rule and its four symptoms go into the launching lane note.
// Docs only: no package.json, no bundle. Idempotent, because land.py runs this prep again inside the lock.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/rule';
const root = path.resolve(process.argv[2] || '.');
const NOTE_TITLE = '## A prep runs twice, so what it writes is a function of the tree (2026-12-24)';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13795.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13795-the-prep-runs-twice-so-it-writes-what-the-tree-says.test.cjs'));

const notePath = path.join(root, 'docs', 'lane-notes', 'launching.md');
let note = fs.readFileSync(notePath, 'utf8');
if (note.indexOf(NOTE_TITLE) < 0) {
  const SECTION = '\n' + NOTE_TITLE + '\n\n' +
'Round 13795, from four refused landings in one night. Every one of them had the same root: a prep runs twice - once when the\n' +
'lane runs it, and again inside the landing lock, where land.py re-applies it before the first attempt - so anything the prep\n' +
'increments, or derives from how many times it has run, is wrong on the second run. What a prep writes has to be a function\n' +
'of the tree it is given, never of how many times it has run.\n\n' +
'The four symptoms, each measured on rounds 13784 and its singles, are worth keeping beside the rule because each one reads\n' +
'as its own unrelated fault until the rule names them together:\n\n' +
'- the lane-note row and the index total, incremented on each run: "carries 101 section(s) and the index says 102".\n' +
'- the version bump, applied on each run: the tree reached 63.4.0 over a base of 63.2.0.\n' +
'- the version stepped past published tags, rather than one step above the base: the same two-step refusal from the other end.\n' +
'- the bundle a round replaces, read from the tree instead of HEAD: on the second run the module stopped declaring the base\n' +
'  bundle\'s removal, and the gate audited 80,000 removed lines one grep at a time.\n\n' +
'The repair is one shape in all four: recompute the row and the total from the files, skip the bump when the tree is already\n' +
'one step above its base, take the base\'s bundle from `git show HEAD:index.html`, and never step past a tag - a published\n' +
'version is the landing\'s refusal and the retry\'s job on a newer base.\n';
  fs.writeFileSync(notePath, note.replace(/\s*$/, '\n') + SECTION);
  console.log('prep: appended the rule and its four symptoms to docs/lane-notes/launching.md');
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

const files = ['docs/lane-notes/launching.md', 'docs/lane-notes.md', 'scripts/prep-13795.cjs',
  'tests/round13795-the-prep-runs-twice-so-it-writes-what-the-tree-says.test.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13795.py', head].concat(files),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13795.py');
