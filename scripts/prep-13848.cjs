// Round 13848 (playlists lane, tooling): a red guard inside land.py's parallel sample is starvation, not a defect. Docs only,
// prose under the guard section, so docs/lane-notes.md is untouched and this round's file set stays disjoint from an app round.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/starv';
const root = path.resolve(process.argv[2] || '.');
const MARK = 'A red guard inside the parallel sample is starvation';
const ANCHOR = '## A prep runs twice, so what it writes is a function of the tree (2026-12-24)';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13848.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13848-a-red-guard-in-the-parallel-sample-is-starvation.test.cjs'));

const notePath = path.join(root, 'docs', 'lane-notes', 'launching.md');
let note = fs.readFileSync(notePath, 'utf8');
if (note.indexOf(MARK) < 0) {
  const PARA = '**' + MARK + ', not a defect.** `tests/round8508-the-gate-runs-the-guards-that-name-a-touched-file.test.cjs` went\n' +
'red inside land.py\'s eight-guard sample for every lane that landed between 05:30 and 05:45, and it is green every time it\n' +
'is run alone on a clean `origin/main` - w5 ran it twice, and this lane ran it once with a round\'s prep applied. The box has\n' +
'one CPU and the sample runs six guards at once, so each runs at about a sixth of its solo speed against a budget written for\n' +
'a solo run. The slowest one is the one that goes red, which is why the name changes from landing to landing.\n\n' +
'What discriminates: run the guard alone on a clean tree. If it passes there and fails only inside the sample, the sample is\n' +
'the finding, not the app. `land.py` already says which reds are not the landing\'s to fix ("1 guard(s) fail on the base too\n' +
'(<base>) and are not this landing\'s to fix"), so the landing proceeds; what the red costs is a retry inside the sample and a\n' +
'lane re-reading its own round. 13821 moves the pool to the box\'s width, so on this box the sample runs one at a time; until\n' +
'it lands, a red in that sample is not evidence about the app, and three lanes read it as one in the same hour.\n\n';
  const at = note.indexOf(ANCHOR);
  if (at < 0) throw new Error('the section this note belongs in was not found');
  fs.writeFileSync(notePath, note.slice(0, at) + PARA + note.slice(at));
  console.log('prep: appended the starvation note to docs/lane-notes/launching.md');
}

const idx = path.join(root, 'docs', 'lane-notes.md');
const t = fs.readFileSync(idx, 'utf8');
const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
const m = t.match(/\| \[launching\.md\]\(lane-notes\/launching\.md\) \| (\d+) \|/);
if (!m) throw new Error('the launching row was not found in the lane-notes index');
if (Number(m[1]) !== sections) throw new Error('the index row says ' + m[1] + ' but launching.md has ' + sections + ' sections - this round adds no section, so the index should not have moved');

const files = ['docs/lane-notes/launching.md', 'scripts/prep-13848.cjs',
  'tests/round13848-a-red-guard-in-the-parallel-sample-is-starvation.test.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13848.py', head].concat(files),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13848.py');
