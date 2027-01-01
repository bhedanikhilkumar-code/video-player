// Round 12839 (playlists lane): no app change. This round answers the question the ratchet at tests/round11239 asks by name:
// can a queue write that restores a snapshot actually lose a row another tab wrote? Measured as a property, the answer is
// no - saveLibInner merges the store's lists with this tab's base and its current list on every save (round 7472), so an
// in-memory assignment cannot overwrite a row the store gained in between. So the round adds the property guard and
// corrects the ratchet's header: 2 counted, at least 3 present, and the third is held behaviourally rather than by name.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
quiet('git reset --hard origin/main');
const base = run('git rev-parse HEAD');
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');

const ratchetPath = cwd + '/tests/round11239-the-queue-undo-ratchet.test.cjs';
let r = fs.readFileSync(ratchetPath, 'utf8');
const MARK = '// Round 12839 (queue lane) corrected the count without changing it:';
if (r.indexOf(MARK) >= 0) console.log('prep: the ratchet header already carries the correction');
else {
  const anchor = 'const RATCHET = 2;  // round 12425: a refused-write rollback and a cross-list move are left, both named in the note\n';
  if (r.indexOf(anchor) < 0) throw new Error('the ratchet line to annotate was not found');
  const note =
    MARK + '\n' +
    '// the ratchet counts the ASSIGNMENT by name, and this tree already carried a third snapshot-restore undo it could not\n' +
    '// see - the snapshot card\'s Restore undo, which writes `prevQ` back (2 counted, at least 3 present). Counting a bare\n' +
    '// identifier on the right-hand side is not the fix either: 13 sites match, 11 of them honest derivations after a merge\n' +
    '// or a filter. The property is what matters and it now holds centrally: saveLibInner merges the store\'s lists with\n' +
    '// this tab\'s base and its current list on every save (round 7472), so a snapshot assignment cannot overwrite a row\n' +
    '// another tab wrote in between. tests/round12839-the-queue-undo-keeps-another-tabs-row.browser.cjs drives that property\n' +
    '// on the snapshot-restore undo - act, write a foreign row into the store as another tab would, press Undo, require the\n' +
    '// row to survive - and it goes red the moment the merge is removed. A new site cannot reintroduce the loss by choosing\n' +
    '// another name, and it will not raise this number: drive the undo instead of counting the name.\n';
  r = r.replace(anchor, anchor + note);
  fs.writeFileSync(ratchetPath, r);
  console.log('prep: the ratchet header now names the third site and the property that holds it');
}

const NOTE_TITLE = '## Round 12839 - the queue undo keeps a row another tab wrote';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The ratchet at `tests/round11239` counts the queue undos that restore a snapshot by assignment (`lib.queue = snap...`) and\n' +
'holds the count at 2, on the rule that it may go down and never up. Its header claimed that what was left was a\n' +
'refused-write rollback and a cross-list move. It was already wrong: the snapshot card\'s Restore offers an Undo that writes\n' +
'`prevQ` back, the same class under a name the pattern cannot see, so the honest figure is 2 counted and at least 3 present.\n\n' +
'The wider pattern is not the answer. Counting a bare identifier on the right-hand side of the assignment matches 13 sites\n' +
'on today\'s tree, eleven of them honest derivations (`lib.queue = out` after a merge, `lib.queue = keep` after a filter),\n' +
'so a wider ratchet would mark honest code as defects and teach the next lane to ignore it.\n\n' +
'So the round measures the property instead of the name, and the property holds. `saveLibInner` reads the store on every\n' +
'save and merges its lists with this tab\'s base and its current list (round 7472), so whatever another tab wrote between\n' +
'the action and the Undo is carried through an in-memory snapshot assignment. The guard drives exactly that: save a\n' +
'snapshot, move a row, restore the snapshot, then write a row straight into the store the way another tab does, press the\n' +
'Undo, and require the foreign row to still be there while the order the restore took away comes back.\n\n' +
'Measured: on the base the store reads ["One","Two","Three","Four"] before the Undo and ["Two","One","Three","Four"] after\n' +
'it - the order restored, the foreign row kept. With the merge in `saveLibInner` disabled in a scratch copy the same guard\n' +
'fails with the store at ["Two","One","Three"], so the guard can fail and the merge is what it is measuring.\n\n' +
'What this does not claim: it drives one undo, the one the ratchet could not see. The two it counts are a refused-write\n' +
'rollback and a cross-list move, and neither is driven here. The header says so, and says that a future site should be\n' +
'held by driving its undo rather than by raising the count.\n\n' +
'Guard: `tests/round12839-the-queue-undo-keeps-another-tabs-row.browser.cjs`. No app change.\n';

const notePath = cwd + '/docs/lane-notes/queue.md';
const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/queue.md already carries the round\'s section');
else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/queue.md'); }
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  const want = '| [queue.md](lane-notes/queue.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    const total = t.match(/^(\d+) sections in all/m);
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for queue.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1) + ', and the total rose with it');
  } else console.log('prep: the lane-notes index already counts the round\'s section');
}

const files = [
  'docs/lane-notes.md',
  'docs/lane-notes/queue.md',
  'scripts/prep-12839.cjs',
  'scripts/land-12839.sh',
  'tests/round11239-the-queue-undo-ratchet.test.cjs',
  'tests/round12839-the-queue-undo-keeps-another-tabs-row.browser.cjs',
  'scripts/patch-12839.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12839.py'; });
execSync('python3 scripts/mkpatch.py scripts/patch-12839.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete none');
console.log('patch scripts/patch-12839.py');
