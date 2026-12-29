// Round 13367 (playlists lane, docs only): write the empty-state audit as a lane note and add its row to the index.
//
// No bundle, no version, no tag. This is a read that needed writing down: it records that the archive's missing control is
// deliberate, so the next lane auditing empty states does not "fix" it with a button that cannot act.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
quiet('git reset --hard origin/main');
const base = run('git rev-parse HEAD');

const NOTE = "# Lane notes: empty states across the app\n\nEvery surface that draws an empty state, what it says, and whether it offers the person a control for the thing it asks\nthem to do. Read from the tip's bundle on 2026-12-22, after rounds 13290, 13338, 13344 and 13347 repaired the four library\ncards. The point of writing it down is the last row: a control that is missing on purpose looks exactly like a control\nsomebody forgot, and the next lane to audit this will find the same asymmetry and add a button that cannot do anything.\n\n## Empty states, audited 2026-12-22\n\n| surface | what it says | control |\n| --- | --- | --- |\n| Queue | \"Queue is empty. Add links with Add to queue.\" | Two chips: Paste a link, Import playlist. |\n| Recently watched | \"Videos you play will show up here.\" | One chip, Paste a link (round 13290). |\n| Favourites | \"No favourites yet. Load a video and tap Add to favourites.\" | One chip, Paste a link (round 13344). |\n| Watch later | \"Nothing saved for later yet. Load a video and tap Watch later.\" | One chip, Paste a link (round 13347). |\n| Saved playlists | \"No saved playlists yet. Fill the queue, type a name above and tap Save.\" | One chip, Playlist name, which focuses the name box (round 13338). |\n| Archive, inside the Watch later card | \"Nothing archived yet. Tap \ud83d\udce5 on a Watch later row to park a video here.\" | None, deliberately: the action lives on a Watch later row and an empty archive has no row to press. The sentence names the control and where it is. Do not add a chip here - it would have nothing to act on. |\n| Library search and scope lines | \"Nothing saved yet to search. Play or save a video first.\", \"Nothing in <list> yet.\", \"Nothing matches. Try another word.\" | The search box is directly above; round 8443 made the scoped-empty line point at clearing the box. |\n| Playlists popover | \"No playlists yet - type a name to make one.\" | The name input and Create button sit directly under the line. |\n| Saved loops panel | \"No saved loops for this video yet.\" | The loop-name input and its save chip sit above it. |\n| Player, saved-in line | \"Not saved in any list yet.\" | A status line; the save chips are beside it. |\n| An opened playlist with nothing in it | \"No videos in this playlist yet.\" | Names the state only; the card's add controls are on screen. |\n\nThe four repaired cards shared one defect because they shared one component: fillList draws an empty list as a sentence and,\nonly when it is handed `emptyActions`, an action row. Four call sites passed no actions; the queue had passed two since it\nwas written. The archive is the fifth fillList call site and the one where no action belongs.\n\nTwo things this audit does not cover, because they are refusals rather than empty states: a press that finds nothing to act\non (toasts, and the playlist card's own status line), and the filter-empty sentences, which name the filter that emptied the\nlist and are answered by that filter.\n";

const notePath = cwd + '/docs/lane-notes/empty-states.md';
if (fs.existsSync(notePath) && fs.readFileSync(notePath, 'utf8') === NOTE) {
  console.log('prep: docs/lane-notes/empty-states.md already carries the audit');
} else {
  fs.writeFileSync(notePath, NOTE);
  console.log('prep: wrote docs/lane-notes/empty-states.md');
}
const headings = (NOTE.match(/^## /gm) || []).length;
if (headings !== 1) throw new Error('the note carries ' + headings + ' "## " headings, and its index row says 1');

const idxPath = cwd + '/docs/lane-notes.md';
let idx = fs.readFileSync(idxPath, 'utf8');
const row = '| [empty-states.md](lane-notes/empty-states.md) | 1 | Empty states across the app: what each surface says when it '
  + 'holds nothing, and whether it offers the control it asks for. |';
if (idx.indexOf('[empty-states.md](lane-notes/empty-states.md)') < 0) {
  const lines = idx.split('\n');
  let lastRow = -1;
  for (let i = 0; i < lines.length; i++) if (/^\| \[/.test(lines[i])) lastRow = i;
  if (lastRow < 0) throw new Error('the index has no table rows to append after');
  lines.splice(lastRow + 1, 0, row);
  idx = lines.join('\n');
  const total = idx.match(/The rows above sum to (\d+) sections/);
  if (!total) throw new Error('the index no longer prints the section total');
  idx = idx.replace(/The rows above sum to \d+ sections/, 'The rows above sum to ' + (Number(total[1]) + 1) + ' sections');
  fs.writeFileSync(idxPath, idx);
  console.log('prep: added the empty-states row to the index and raised the total from ' + total[1] + ' to ' + (Number(total[1]) + 1));
} else console.log('prep: the index already carries the empty-states row');

// The ledger row. land.py refuses a landing whose module does not declare rounds/NUMBERS.md's base hash, and the row
// land writes would otherwise arrive in a file no patch script authorised. Idempotent by number.
{
  const led = cwd + '/rounds/NUMBERS.md';
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const row = '| 13367 | queue | ' + day + ' | Round 13367 (playlists): the empty states, audited - and the one control that is missing on purpose |';
  const have = fs.readFileSync(led, 'utf8');
  if (have.indexOf('| 13367 | queue |') < 0) {
    fs.writeFileSync(led, have.replace(/\s*$/, '\n') + row + '\n');
    console.log('prep: added the ledger row for 13367');
  } else console.log('prep: rounds/NUMBERS.md already carries the row for 13367');
}
const files = [
  'docs/lane-notes/empty-states.md',
  'docs/lane-notes.md',
  'rounds/NUMBERS.md',
  'scripts/prep-13367.cjs',
  'scripts/land-13367.sh',
];
execSync('python3 scripts/mkpatch.py scripts/patch-13367.py ' + JSON.stringify(base) + ' ' +
  files.filter(function (f) { return f !== 'scripts/patch-13367.py'; })
       .map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13367.py');
