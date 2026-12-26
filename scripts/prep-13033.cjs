// Round 13033 (w11): re-apply onto the tree it is given and print the plan land.py's --prep reads. No fetch, no reset: land.py
// takes the lock first and hands this the tree at the base the landing chose, then adopts the base printed here.
//
// The defect: a typed edit in the subtitle workbench survives only in its text box until Apply is pressed. The transcript
// reader's dirty check compared the cue list against the copy it was loaded with, and both the reader's file choose and the
// beforeunload warning read only that - so choosing a second file threw a typed edit away with no question, and leaving the
// tab gave no warning, while the workbench's own line switch did ask. One predicate now answers for all three.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const html = () => fs.readFileSync(cwd + '/index.html', 'utf8');
const named = (n) => (html().match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
// The name this round starts from is the one the BASE names, read out of HEAD, never out of the working index.html: on a
// second run (land.py runs the prep again on the lock's base) the working tree already names the round's own bundle, and
// reading it there made a prep treat the new name as the old one - it skipped its edits and printed a delete for the bundle
// the tree needs, which the gate then refused as an unauthored removal.
const namedIn = (page, n) => (page.match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
let headPage = '';
try { headPage = run('git show HEAD:index.html'); } catch (e) {}
const old = { 1: namedIn(headPage, 1) || named(1), 2: namedIn(headPage, 2) || named(2), 3: namedIn(headPage, 3) || named(3) };
const cur = { 1: named(1), 2: named(2), 3: named(3) };
if (!old[1] || !old[2] || !old[3]) throw new Error('neither HEAD nor index.html names all three bundles');
if (!cur[1] || !cur[2] || !cur[3]) throw new Error('index.html does not name all three bundles');

const TEST = 'tests/round13033-the-workbench-asks-before-the-reader-drops-a-typed-edit.browser.cjs';
const NOTE_HEAD = '## Round 13033 (w11): the workbench asks before the reader drops a typed edit\n';

const OLD_DIRTY = '    function dirty263(){if(!loaded263||!cues.length)return false;';
const NEW_DIRTY =
  '    // Round 13033 (w11): the workbench below keeps a typed edit in its box until Apply is pressed, and this card\'s\n' +
  '    // dirty check only looked at the lines it had already been given - so choosing a second file threw a typed edit away\n' +
  '    // with no question and leaving the tab gave no warning, while the workbench\'s own line switch did ask. The workbench\n' +
  '    // registers its box here and both surfaces read it through dirty263, so the three cannot drift apart again.\n' +
  '    function pending263(){try{return typeof window.__vpEditPending262===\'function\'&&!!window.__vpEditPending262();}catch(e){return false;}}\n' +
  '    function dirty263(){if(pending263())return true;if(!loaded263||!cues.length)return false;';

const OLD_SWITCH =
  "  $('edCue262').onchange=function(){\n" +
  '    var box=this,next=Number(box.value),a=transcript261.read(),cur=a[selected];\n' +
  '    var dirty=!!cur&&($(\'edText262\').value!==String(cur.text)||Number($(\'edStart262\').value)!==Number(cur.start)||Number($(\'edEnd262\').value)!==Number(cur.end));';
const NEW_SWITCH =
  '  // Round 13033 (w11): one predicate answers "does the box hold an edit Apply has not taken", so the line switch here,\n' +
  '  // the reader\'s file choose and the beforeunload warning all answer it the same way. It reads the cue the box is\n' +
  '  // actually showing, not the last one selected, because a reload of the list can move the selection underneath it.\n' +
  '  function boxDirty262(){var x=transcript261.read()[Number($(\'edCue262\').value)];return !!x&&($(\'edText262\').value!==String(x.text)||Number($(\'edStart262\').value)!==Number(x.start)||Number($(\'edEnd262\').value)!==Number(x.end));}\n' +
  "  $('edCue262').onchange=function(){\n" +
  '    var box=this,next=Number(box.value),a=transcript261.read(),cur=a[selected];\n' +
  '    var dirty=boxDirty262();';

const OLD_HOOK = '    transcript261.listen(function(){if(!own){old=null;selected=0;clear5537();}refresh();});(window.__relang=window.__relang||[]).push(paint);refresh();';
const NEW_HOOK =
  '    // Round 13033 (w11): the reader asks before it replaces the lines this box is editing, so it has to see a typed\n' +
  '    // edit too; the workbench publishes the predicate and the reader\'s dirty check calls it.\n' +
  '    window.__vpEditPending262=function(){return boxDirty262();};\n' +
  '    transcript261.listen(function(){if(!own){old=null;selected=0;clear5537();}refresh();});(window.__relang=window.__relang||[]).push(paint);refresh();';

let body = fs.readFileSync(cwd + '/' + cur[1], 'utf8');
if (body.indexOf('Round 13033 (w11)') >= 0) {
  // Second run, the one land.py makes inside the lock. Two shapes arrive here: the bundle was edited AND renamed (done), or it
  // was edited and the relink never happened (not done - fall through to the relink with the edits skipped). The plan the
  // first run printed is in the patch module; if it already names a bundle, reprint the plan and touch nothing, so two runs
  // print the same plan and the same patch hash.
  const modPath = cwd + '/scripts/patch-13033.py';
  if (fs.existsSync(modPath)) {
    const decl = fs.readFileSync(modPath, 'utf8').split('\n')
      .map(function (l) { return /^(?:WHOLEFILE|BASEFILE)_\d+ = "([^"]+)"/.exec(l); })
      .filter(Boolean)
      .map(function (m) { const p2 = m[1].split(' '); return { path: p2[0], before: p2[1], after: p2[2] || p2[1] }; });
    const planned = decl.filter(function (d) { return d.after !== 'absent'; }).map(function (d) { return d.path; });
    const plannedDel = decl.filter(function (d) { return d.after === 'absent'; }).map(function (d) { return d.path; });
    // The module never declares itself; the first run's plan carries it, so the reprinted plan does too.
    if (planned.indexOf('scripts/patch-13033.py') < 0) planned.push('scripts/patch-13033.py');
    if (decl.length) {
      console.log('prep: the tree already carries this round, renamed and all; reprinting the first run\'s plan');
      console.log('base ' + base);
      console.log('files ' + planned.join(' '));
      console.log('delete ' + plannedDel.join(' '));
      console.log('patch scripts/patch-13033.py');
      process.exit(0);
    }
    console.log('prep: the round is in the bundle but the relink never happened - relinking, not re-editing');
  } else {
    console.log('prep: the round is in the bundle but there is no patch module yet - relinking');
  }
} else {
  if (cur[1] !== old[1]) throw new Error('the base names ' + old[1] + ' but the tree names ' + cur[1] + ' and carries no round marker - refusing to guess');
  for (const [what, s2] of [['the reader dirty check', OLD_DIRTY], ['the workbench line switch', OLD_SWITCH], ['the workbench listen line', OLD_HOOK]]) {
    if (body.split(s2).length - 1 !== 1) throw new Error(what + ' is not in app-1 exactly once');
  }
  body = body.replace(OLD_DIRTY, NEW_DIRTY).replace(OLD_SWITCH, NEW_SWITCH).replace(OLD_HOOK, NEW_HOOK);
  fs.writeFileSync(cwd + '/' + cur[1], body);
  execSync('node --check ' + JSON.stringify(cwd + '/' + cur[1]), { stdio: 'inherit' });
  console.log('prep: the typed edit is visible to the reader and to the tab warning, through one predicate');
}

if (!fs.existsSync(cwd + '/' + TEST)) throw new Error(TEST + ' is not in the tree, so this round would commit without its guard');

// A reset to the base leaves the renamed bundle behind as an untracked file; delete those before relinking, so the tree
// carries exactly one bundle per number and the relink cannot refuse on a file index.html does not name.
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-[123]\.[0-9a-f]{10}\.js$/.test(f)) continue;
  if (f === cur[1] || f === cur[2] || f === cur[3] || f === old[1] || f === old[2] || f === old[3]) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) {}
  if (!tracked) { fs.unlinkSync(f); console.log('prep: removed stale ' + f); }
}

const now = {};
for (const n of [1, 2, 3]) {
  const b = fs.readFileSync(cwd + '/' + cur[n], 'utf8');
  const want = 'app-' + n + '.' + crypto.createHash('sha1').update(b).digest('hex').slice(0, 10) + '.js';
  if (want === cur[n]) { now[n] = want; continue; }
  fs.writeFileSync(cwd + '/' + want, b); fs.unlinkSync(cwd + '/' + cur[n]); now[n] = want;
  console.log('renamed ' + cur[n] + ' -> ' + want);
}
let page = html();
for (const n of [1, 2, 3]) if (now[n] !== cur[n]) { if (page.indexOf('"' + cur[n] + '"') < 0) throw new Error('index.html does not point at ' + cur[n]); page = page.replace('"' + cur[n] + '"', '"' + now[n] + '"'); }
fs.writeFileSync(cwd + '/index.html', page);
{
  const manPath = cwd + '/scripts/bundles.manifest';
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    for (const n of [1, 2, 3]) if (parts[0] === cur[n] || parts[0] === old[n]) return now[n] + ' ' + now[n].split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
}
for (const n of [1, 2, 3]) if (named(n) !== now[n]) throw new Error('index.html names ' + named(n) + ' for app-' + n);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-[123]\.[0-9a-f]{10}\.js$/.test(f)) continue;
  if (f === now[1] || f === now[2] || f === now[3]) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) {}
  if (!tracked) { fs.unlinkSync(f); console.log('prep: removed stray ' + f); }
}

const NOTE = NOTE_HEAD + `
The subtitle workbench keeps a typed edit in its box until **Apply line edit** is pressed, and the transcript reader above it
decides whether it is safe to replace the lines it is showing. Measured on the base (\`e7089e5a\`): opened \`a.srt\` (two lines),
typed "Edited first line" into \`#edText262\` without pressing Apply, then chose \`b.srt\` through \`#trFile261\`. No question was
asked - a wrapped \`window.vpConfirm\` recorded no call at all - the card went to \`b.srt\`, its one line, and the box was refilled
to "Other file line". A cancelable \`beforeunload\` dispatched with that same typed edit was not prevented, while pressing Apply
first made it prevented: the warning fired for an applied edit and not for a typed one.

The cause was one predicate. The reader's \`dirty263()\` compared the cue list against the copy it had been loaded with, and both
the file choose (\`#trFile261\`) and the beforeunload warning read only that, so a box holding an edit Apply had not taken was
invisible to both. The workbench's own line switch already asked ("Discard your edit to this line?"), so the same fact was known
in one place and not in the other.

The repair is one predicate, \`boxDirty262()\`, used by the workbench's line switch and published to the reader as
\`window.__vpEditPending262\`; \`dirty263()\` asks it first, so the file choose and the beforeunload warning now see a typed edit.
The boundary is ask, not block: the file choose already carries the sentence for exactly this case ("Load the new file and lose
the edits you made to this one?"), so an unapplied edit gets that same question and answering Load proceeds. No sentence, no
control and no file-reading path was added.

Guard: \`${TEST}\`. Red on the base at the typed-edit \`beforeunload\` (\`actual: false, expected: true\`) and at the file choose
(no question, file replaced, typed text gone); green with the repair. Controls both ways: a clean card is not held open and is
asked nothing; a typed edit is held open; answering no keeps \`a.srt\`, both its lines and the typed text; answering Load gives
\`b.srt\` with its own line; and an applied edit is still asked about and still holds the tab open.

The general form: a surface that protects work it can see, and a sibling that protects only the work it was told about, will drop
the rest silently. The predicate belongs to the thing that holds the edit, not to each reader of it.
`;
{
  const notePath = cwd + '/docs/lane-notes/w11.md';
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_HEAD) >= 0) console.log('prep: w11.md already carries this section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + '\n' + NOTE); console.log('prep: appended the section to docs/lane-notes/w11.md'); }
}

const files = ['index.html', now[1], 'scripts/bundles.manifest', 'docs/lane-notes/w11.md',
  'scripts/prep-13033.cjs', 'scripts/land-13033.sh', TEST, 'scripts/patch-13033.py'];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13033.py'; }).concat([old[1]]);
execSync('python3 scripts/mkpatch.py scripts/patch-13033.py ' + JSON.stringify(base) + ' ' + moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old[1]);
console.log('patch scripts/patch-13033.py');
