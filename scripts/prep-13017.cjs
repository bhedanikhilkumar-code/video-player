// Round 13017 (w2): re-apply onto the tree it is given and print the plan land.py's --prep reads. No fetch, no reset.
//
// The defect: Drop Shorts and Drop 30+ min skip pinned rows, count only the unpinned ones, and on a count of zero said there
// was no such upcoming video at all - while the pinned row of exactly that kind sat in the list, locked. Clear upcoming and
// Keep next 10 already answer the pinned case in words; one helper answers for all four now.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const html = () => fs.readFileSync(cwd + '/index.html', 'utf8');
const named = (n) => (html().match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
const old = { 1: named(1) };
if (!old[1]) throw new Error('index.html does not name app-1');
const file = cwd + '/' + old[1];
let s = fs.readFileSync(file, 'utf8');

const HELPER_ANCHOR = '  var clearUpcomingBtn = $("clearUpcomingBtn");';
const HELPER =
'  // Round 13017 (w2): every queue clean-up chip that skips locked rows answers the same way - "nothing to do" only when\n' +
'  // nothing matched, and the lock named when the only rows it would have taken are pinned. Measured before this round: a\n' +
'  // queue holding one pinned upcoming Short, and Drop Shorts said "No upcoming Short (under a minute) with a learned\n' +
'  // length." while that row sat in the list, still locked. Clear upcoming and Keep next 10 already answered this way.\n' +
'  function queueNoOp13017(pinned, noneText, pinnedText) {\n' +
'    if (pinned > 0) return T(pinnedText || "Only pinned videos upcoming - pinned rows stay.");\n' +
'    return noneText ? T(noneText) : "";\n' +
'  }\n';

const EDITS = [
  ['    if (dropped <= 0) { toast(T("Only pinned videos upcoming - pinned rows stay.")); return; }',
   '    if (dropped <= 0) { toast(queueNoOp13017(kept.length)); return; }'],
  ['      if (extra - keptPin.length <= 0) { toast(T("Only pinned videos past the kept ten - pinned rows stay.")); return; }',
   '      if (extra - keptPin.length <= 0) { toast(queueNoOp13017(keptPin.length, "", "Only pinned videos past the kept ten - pinned rows stay.")); return; }'],
  ['      var start = qPos + 1, n = 0, snap = lib.queue.slice(), sp = qPos, sa = qAfter, qAfterNew = qAfter;',
   '      var start = qPos + 1, n = 0, pinOnly13017 = 0, snap = lib.queue.slice(), sp = qPos, sa = qAfter, qAfterNew = qAfter;'],
  ['        if (typeof d === "number" && d > 0 && d < 61 && !x.pin) { n++; if (i < sa) qAfterNew--; else if (i === sa) qAfterNew = -1; return false; }',
   '        if (typeof d === "number" && d > 0 && d < 61) {\n          if (x.pin) { pinOnly13017++; return true; }\n          n++; if (i < sa) qAfterNew--; else if (i === sa) qAfterNew = -1; return false;\n        }'],
  ['      if (!n) { window.toastFail9064(T("No upcoming Short (under a minute) with a learned length.")); return; }',
   '      if (!n) { window.toastFail9064(queueNoOp13017(pinOnly13017, "No upcoming Short (under a minute) with a learned length.")); return; }'],
  ['      var start = qPos + 1, n = 0, snap = lib.queue.slice(), sp = qPos, sa = qAfter;',
   '      var start = qPos + 1, n = 0, pinOnly13017 = 0, snap = lib.queue.slice(), sp = qPos, sa = qAfter;'],
  ['        if (typeof d === "number" && d > 1800 && !x.pin) { n++; if (i < sa) qAfterNew--; else if (i === sa) qAfterNew = -1; return false; }',
   '        if (typeof d === "number" && d > 1800) {\n          if (x.pin) { pinOnly13017++; return true; }\n          n++; if (i < sa) qAfterNew--; else if (i === sa) qAfterNew = -1; return false;\n        }'],
  ['      if (!n) { window.toastFail9064(T("No upcoming video with a learned length over 30 minutes.")); return; }',
   '      if (!n) { window.toastFail9064(queueNoOp13017(pinOnly13017, "No upcoming video with a learned length over 30 minutes.")); return; }'],
];

if (s.indexOf('function queueNoOp13017(') >= 0) {
  console.log('prep: the queue clean-up chips already ask queueNoOp13017');
} else {
  for (const [oldText, newText] of EDITS) {
    const n = s.split(oldText).length - 1;
    if (n !== 1) throw new Error('an anchor was found ' + n + ' times, not once: ' + oldText.slice(0, 90));
    s = s.replace(oldText, newText);
  }
  if (s.split(HELPER_ANCHOR).length - 1 !== 1) throw new Error('the clear-upcoming block was not found exactly once');
  s = s.replace(HELPER_ANCHOR, HELPER + HELPER_ANCHOR);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the four queue clean-up chips ask one helper, and the two drop chips count the locked rows they keep');
}

const NOTE_HEAD = '## Round 13017 (w2): the drop chips name the lock, not an empty list\n';
const NOTE = NOTE_HEAD + `
Drop Shorts and Drop 30+ min skip locked rows (\`!x.pin\`), count only the unpinned matches, and on a count of zero said there
was no such upcoming video at all. With the only upcoming Short (or the only upcoming 30+ min video) pinned, the chip said no
such video existed while that row sat in the list on screen, locked. Measured on the tree before this round, 390x844, a queue
of two seeded and a history row carrying the length: Drop Shorts answered "No upcoming Short (under a minute) with a learned
length." and the pinned row was still there, still pinned.

The rule was already in the code, in two of the four chips: Clear upcoming answers "Only pinned videos upcoming - pinned rows
stay." and Keep next 10 answers "Only pinned videos past the kept ten - pinned rows stay." Drop Shorts and Drop 30+ min were the
two that still pretended there was nothing to do. So this adds no feature and no sentence: one helper,
\`queueNoOp13017(pinned, noneText, pinnedText)\`, answers for all four, and the two sentences are the ones the app already said.

Guard: \`tests/round13017-the-queue-drop-chips-name-the-lock.browser.cjs\`. Red on the base on "the chip does not say there is no
upcoming Short while a pinned Short is in the queue", with the shipped sentence quoted in the failure; green with the repair,
and the same shape for the 30+ min chip. Its controls: an unpinned Short still answers "Queue trimmed: Shorts removed 1" and
leaves only the Long, and Keep next 10 still says its own sentence when the rows past the kept ten are pinned and cuts nothing.

The general form: a filter that protects a row and a count that ignores it disagree the moment the protection is the only thing
standing in the way - and the answer it gives then is a sentence about an empty list, which is the one thing a person can see
is untrue.
`;
{
  const notePath = cwd + '/docs/lane-notes/w2.md';
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_HEAD) >= 0) console.log('prep: w2.md already carries this section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + '\n' + NOTE); console.log('prep: appended the section to docs/lane-notes/w2.md'); }
}

let newBundle = old[1];
{
  const body = fs.readFileSync(file, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want !== old[1]) {
    fs.writeFileSync(cwd + '/' + want, body); fs.unlinkSync(file);
    let page = html();
    if (page.indexOf('"' + old[1] + '"') < 0) throw new Error('index.html does not point at ' + old[1]);
    fs.writeFileSync(cwd + '/index.html', page.replace('"' + old[1] + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      return parts[0] === old[1] ? want + ' ' + want.split('.')[1] : line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    newBundle = want;
    console.log('renamed ' + old[1] + ' -> ' + want);
  }
}
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) {}
  if (!tracked) { fs.unlinkSync(f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'scripts/bundles.manifest', 'docs/lane-notes/w2.md',
  'scripts/prep-13017.cjs', 'scripts/land-13017.sh',
  'tests/round13017-the-queue-drop-chips-name-the-lock.browser.cjs', 'scripts/patch-13017.py'];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13017.py'; }).concat([old[1]]);
execSync('python3 scripts/mkpatch.py scripts/patch-13017.py ' + JSON.stringify(base) + ' ' + moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old[1]);
console.log('patch scripts/patch-13017.py');
