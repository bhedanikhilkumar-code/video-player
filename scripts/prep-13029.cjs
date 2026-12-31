// Round 13029 (w2): re-apply onto the tree it is given and print the plan land.py's --prep reads. No fetch, no reset: land.py
// takes the lock first and hands this the tree at the base the landing chose, then adopts the base printed here.
//
// The defect: Remove duplicates keeps a pinned copy (round 297's rule: pinned rows survive every clean-up chip) and counts only
// the unpinned copies it took. With two pinned copies of one video in the queue it took nothing, counted 0, and answered "No
// duplicates in the queue." over the two copies on screen. The card's other clean-up chips name the pin when the pin is the
// only thing in the way; this one did not.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const html = () => fs.readFileSync(cwd + '/index.html', 'utf8');
const named = (n) => (html().match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
// The name this round starts from is the one the BASE names, read out of HEAD, never out of the working index.html: on a
// second run (land.py runs the prep again on the lock's base) the working tree already names the round's own bundle, and
// reading it there made a prep treat the new name as the old one - it skipped its edits and printed a delete for the bundle
// the tree needs, which the gate then refused as an unauthored removal (w13's 13017, w19's 13018 before it was fixed).
const namedIn = (page, n) => (page.match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
let headPage = '';
try { headPage = run('git show HEAD:index.html'); } catch (e) {}
const old = { 1: namedIn(headPage, 1) || named(1), 2: namedIn(headPage, 2) || named(2), 3: namedIn(headPage, 3) || named(3) };
const cur = { 1: named(1), 2: named(2), 3: named(3) };
if (!old[1] || !old[2] || !old[3]) throw new Error('neither HEAD nor index.html names all three bundles');
if (!cur[1] || !cur[2] || !cur[3]) throw new Error('index.html does not name all three bundles');

const OLD_DECL = '    var seen = {}, nq = [], nqPos = -1, removed = 0, snap = lib.queue.slice(), sp = qPos, sa = qAfter, qAfterNew = qAfter, dupGone9981 = [];\n';
const NEW_DECL = '    var seen = {}, nq = [], nqPos = -1, removed = 0, pinDup13029 = 0, snap = lib.queue.slice(), sp = qPos, sa = qAfter, qAfterNew = qAfter, dupGone9981 = [];\n';
const OLD_LOOP = '      if (seen[it.id] && !it.pin) { removed++;';
const NEW_LOOP = '      if (seen[it.id] && it.pin) pinDup13029++;\n      if (seen[it.id] && !it.pin) { removed++;';
const OLD_LINE = '    if (!removed) { showLibErr(T("No duplicates in the queue.")); return; }\n';
const NEW_LINE =
  '    // Round 13029 (w2): a pinned copy survives this chip (round 297\'s rule), so a queue whose only duplicates are pinned\n' +
  '    // took nothing, counted 0, and answered "No duplicates in the queue." over the two copies on screen. The pinned copies\n' +
  '    // are counted before the answer, the way the card\'s other clean-up chips name the pin when the pin is the way.\n' +
  '    if (!removed) { if (pinDup13029 > 0) { showLibErr(T("The only duplicates are pinned - unpin one first.")); return; } showLibErr(T("No duplicates in the queue.")); return; }\n';
const ANCHOR = '  var dedupeQueueBtn = $("dedupeQueueBtn");\n';
const ASSIGN =
  '  // Round 13029 (w2): the sentence this round adds, with its rows, next to the chip that says it.\n' +
  '  Object.assign(TR_MSG, {\n' +
  '    "The only duplicates are pinned - unpin one first.": ["\u0921\u0941\u092a\u094d\u0932\u093f\u0915\u0947\u091f \u0938\u093f\u0930\u094d\u092b\u093c \u092a\u093f\u0928 \u0915\u093f\u090f \u0939\u0941\u090f \u0939\u0948\u0902 - \u092a\u0939\u0932\u0947 \u090f\u0915 \u0905\u0928\u092a\u093f\u0928 \u0915\u0930\u0947\u0902\u0964", "\u0aa1\u0ac1\u0aaa\u0acd\u0ab2\u0abf\u0a95\u0ac7\u0a9f \u0aab\u0a95\u0acd\u0aa4 \u0aaa\u0abf\u0aa8 \u0a95\u0ab0\u0ac7\u0ab2\u0abe \u0a9b\u0ac7 - \u0aaa\u0ab9\u0ac7\u0ab2\u0abe \u0a8f\u0a95 \u0a85\u0aa8\u0aaa\u0abf\u0aa8 \u0a95\u0ab0\u0acb."]\n' +
  '  });\n';

let body = fs.readFileSync(cwd + '/' + cur[1], 'utf8');
if (body.indexOf('Round 13029 (w2)') >= 0) {
  // Second run, the one land.py makes inside the lock. Two shapes arrive here: the bundle was edited AND renamed (done), or
  // it was edited and the relink never happened (not done - fall through to the relink with the edits skipped). The plan the
  // first run printed is in the patch module; if index.html already names that renamed bundle, reprint the plan and touch
  // nothing, so two runs print the same plan and the same patch hash.
  const modPath = cwd + '/scripts/patch-13029.py';
  if (fs.existsSync(modPath)) {
    const decl = fs.readFileSync(modPath, 'utf8').split('\n')
      .map(function (l) { return /^(?:WHOLEFILE|BASEFILE)_\d+ = "([^"]+)"/.exec(l); })
      .filter(Boolean)
      .map(function (m) { const p2 = m[1].split(' '); return { path: p2[0], before: p2[1], after: p2[2] || p2[1] }; });
    const planned = decl.filter(function (d) { return d.after !== 'absent'; }).map(function (d) { return d.path; });
    const plannedDel = decl.filter(function (d) { return d.after === 'absent'; }).map(function (d) { return d.path; });
    // The module never declares itself; the first run's plan carries it, so the reprinted plan does too.
    if (planned.indexOf('scripts/patch-13029.py') < 0) planned.push('scripts/patch-13029.py');
    if (decl.length) {
      console.log('prep: the tree already carries this round, renamed and all; reprinting the first run\'s plan');
      console.log('base ' + base);
      console.log('files ' + planned.join(' '));
      console.log('delete ' + plannedDel.join(' '));
      console.log('patch scripts/patch-13029.py');
      process.exit(0);
    }
    console.log('prep: the round is in the bundle but the relink never happened - relinking, not re-editing');
  } else {
    console.log('prep: the round is in the bundle but there is no patch module yet - relinking');
  }
} else {
  if (cur[1] !== old[1]) throw new Error('the base names ' + old[1] + ' but the tree names ' + cur[1] + ' and carries no round marker - refusing to guess');
  for (const [what, s2] of [['the dedupe declaration', OLD_DECL], ['the dedupe loop', OLD_LOOP], ['the dedupe no-op line', OLD_LINE], ['the dedupeQueueBtn anchor', ANCHOR]]) {
    if (body.split(s2).length - 1 !== 1) throw new Error(what + ' is not in app-1 exactly once');
  }
  body = body.replace(OLD_DECL, NEW_DECL).replace(OLD_LOOP, NEW_LOOP).replace(OLD_LINE, NEW_LINE).replace(ANCHOR, ASSIGN + ANCHOR);
  fs.writeFileSync(cwd + '/' + cur[1], body);
  execSync('node --check ' + JSON.stringify(cwd + '/' + cur[1]), { stdio: 'inherit' });
  console.log('prep: the dedupe names the pinned copy, and the sentence has its rows next to it');
}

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

const NOTE_HEAD = '## Round 13029 (w2): the queue\'s Remove duplicates names the pinned copy\n';
const NOTE = NOTE_HEAD + `
The queue's **Remove duplicates** chip keeps a pinned copy of a video (round 297's rule: a pinned row survives every clean-up
chip) and counts only the unpinned copies it takes. With two pinned copies of one video in the queue it took nothing, counted
\`removed = 0\`, and answered "No duplicates in the queue." - over the two copies sitting on screen.

Measured on the base (\`5e40c24b\`), queue of three with the first two rows the same video and both pinned: the chip printed
\`{"line":"No duplicates in the queue.","notes":[]}\` and the queue came back unchanged. Nothing was lost, and the sentence is
the one thing this card's clean-up chips may not say over rows the person can see.

The repair counts the pinned copies as the chip walks the queue and, when it removed nothing and pinned copies were what it
skipped, says "The only duplicates are pinned - unpin one first." - the sentence this card's other chips already use for a
pin that is the only thing in the way. With no duplicate at all it keeps saying "No duplicates in the queue." The removal, the
qAfter bookkeeping, the toast and the queue write are untouched; the new sentence sits with the dictionary beside the chip,
with its Hindi and Gujarati rows, so it answers cold.

Guard: \`tests/round13029-the-queue-dedupe-names-the-pinned-copy.browser.cjs\`. Red on the base at the pinned pair, with the
empty sentence quoted above; green with the repair. Control 1: a pinned copy and an unpinned copy of one video still lose the
unpinned one and the chip still says "1 duplicate removed", leaving the pinned copy. Control 2: a queue with no duplicate at
all still says "No duplicates in the queue."

The general form, again: a chip that protects a row and a count that ignores the protection will answer "nothing here" over
rows the person can see. Remove duplicates was the last chip in this card that did it.
`;
{
  const notePath = cwd + '/docs/lane-notes/w2.md';
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_HEAD) >= 0) console.log('prep: w2.md already carries this section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + '\n' + NOTE); console.log('prep: appended the section to docs/lane-notes/w2.md'); }
}

const files = ['index.html', now[1], 'scripts/bundles.manifest', 'docs/lane-notes/w2.md',
  'scripts/prep-13029.cjs', 'scripts/land-13029.sh',
  'tests/round13029-the-queue-dedupe-names-the-pinned-copy.browser.cjs', 'scripts/patch-13029.py'];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13029.py'; }).concat([old[1]]);
execSync('python3 scripts/mkpatch.py scripts/patch-13029.py ' + JSON.stringify(base) + ' ' + moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old[1]);
console.log('patch scripts/patch-13029.py');
