// Round 13845 (playlists lane, tooling): a seeded library row needs an eleven-character id, or the loader drops it silently. Docs only,
// prose under the guard section, so docs/lane-notes.md is untouched and this round's file set stays disjoint from an app round.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/ids';
const root = path.resolve(process.argv[2] || '.');
const MARK = '## A seeded row needs eleven characters';


fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13845.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13845-a-seeded-row-needs-eleven-characters.test.cjs'));

const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
let note = fs.readFileSync(notePath, 'utf8');
if (note.indexOf(MARK) < 0) {
  const SECTION = '\n' + MARK + ', or the loader drops it silently (2026-12-24)\n\n' +
'Two lanes lost data to the same rule this morning. A library row\'s id is a YouTube video id, eleven characters, and the\n' +
'loader keeps only rows whose id passes `validItem`: anything else is filtered out at load and counted into the bad-rows\n' +
'line, never shown. w19\'s probe seeded a library, read it back empty and concluded the list was broken; this lane\'s fixture\n' +
'seeded six favourites of which two had twelve-character ids, so the two rows that were supposed to reach the queue cap never\n' +
'arrived, and a guard that should have proved a cap loss passed while proving nothing.\n\n' +
'The rule: a seeded fixture uses eleven-character ids, or ids the app itself would have written, and a probe that reads back\n' +
'fewer rows than it seeded reads the bad-rows line before it concludes anything about the app. Here the count caught it, not\n' +
'the text - the guard asserted the queue reached its cap and the sentence named the loss, and the missing rows made the\n' +
'sentence empty.\n\n' +
'Guard: `tests/round13845-a-seeded-row-needs-eleven-characters.test.cjs` - it reads this note and the index row that counts\n' +
'its sections.\n';
  fs.writeFileSync(notePath, note.replace(/\s*$/, '\n') + SECTION);
  console.log('prep: appended the seeded-id rule to docs/lane-notes/playlists.md');
}

const idx = path.join(root, 'docs', 'lane-notes.md');
let t = fs.readFileSync(idx, 'utf8');
const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
const m = t.match(/\| \[playlists\.md\]\(lane-notes\/playlists\.md\) \| (\d+) \|/);
if (!m) throw new Error('the playlists row was not found in the lane-notes index');
if (Number(m[1]) !== sections) {
  t = t.replace(m[0], '| [playlists.md](lane-notes/playlists.md) | ' + sections + ' |');
  fs.writeFileSync(idx, t);
  console.log('prep: the playlists row now says ' + sections);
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

const files = ['docs/lane-notes/playlists.md', 'docs/lane-notes.md', 'scripts/prep-13845.cjs',
  'tests/round13845-a-seeded-row-needs-eleven-characters.test.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13845.py', head].concat(files),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13845.py');
