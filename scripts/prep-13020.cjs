// Round 13020 (w2): re-apply onto the tree it is given and print the plan land.py's --prep reads. No fetch, no reset: land.py
// takes the lock first and hands this the tree at the base the landing chose, then adopts the base printed here.
//
// The defect: the queue's Clear watched keeps pinned rows and removes the unpinned ones above the playing video. With every
// row above it pinned it kept them all, counted 0, and answered "No watched videos before the current one." - the sentence
// the chip gives for an empty queue - with the watched rows still on screen. The card's other clean-up chips name the lock
// when pins are all that is left; this one did not.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const html = () => fs.readFileSync(cwd + '/index.html', 'utf8');
const named = (n) => (html().match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
// The name this round starts from is the one the BASE names, read out of HEAD, never out of the working index.html: on a
// second run (land.py runs the prep again on the lock's base) the working tree already names the round's own bundle, and
// reading it there made this prep treat the new name as the old one - it skipped its edits and printed a delete for the
// bundle the tree needs, which the gate then refused as an unauthored removal (w13's 13017).
const namedIn = (page, n) => (page.match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
let headPage = '';
try { headPage = run('git show HEAD:index.html'); } catch (e) {}
const old = { 1: namedIn(headPage, 1) || named(1), 2: namedIn(headPage, 2) || named(2), 3: namedIn(headPage, 3) || named(3) };
const cur = { 1: named(1), 2: named(2), 3: named(3) };
if (!old[1] || !old[2] || !old[3]) throw new Error('neither HEAD nor index.html names all three bundles');
if (!cur[1] || !cur[2] || !cur[3]) throw new Error('index.html does not name all three bundles');

const OLD_LINE = '    if (n <= 0) { showLibErr(T("No watched videos before the current one.")); return; }\n';
const NEW_LINE =
  '    // Round 13020 (w2): pinned rows above the playing one survive this chip, and when they were all that was there the\n' +
  '    // count came out 0 and the chip answered "No watched videos before the current one." over the rows it had just kept -\n' +
  '    // the same sentence, word for word, that the queue gives when there is nothing there at all. The card\'s other clean-up\n' +
  '    // chips name the lock when pins are all that is left (Clear upcoming, Keep next 10); this was the last one that did not.\n' +
  '    if (n <= 0) { if (keptPin.length) { showLibErr(T("Only pinned videos before this one - pinned rows stay.")); return; } showLibErr(T("No watched videos before the current one.")); return; }\n';
const ANCHOR = '  var clearPlayedBtn = $("clearPlayedBtn");\n';
const ASSIGN =
  '  // Round 13020 (w2): the sentence this round adds, with its rows, next to the chip that says it.\n' +
  '  Object.assign(TR_MSG, {\n' +
  '    "Only pinned videos before this one - pinned rows stay.": ["\u0907\u0938\u0938\u0947 \u092a\u0939\u0932\u0947 \u0938\u093f\u0930\u094d\u092b\u093c \u092a\u093f\u0928 \u0915\u093f\u090f \u0935\u0940\u0921\u093f\u092f\u094b \u0939\u0948\u0902 - \u092a\u093f\u0928 \u092a\u0902\u0915\u094d\u0924\u093f\u092f\u093e\u0901 \u0930\u0939\u0924\u0940 \u0939\u0948\u0902.", "\u0a86 \u0aaa\u0ab9\u0ac7\u0ab2\u0abe\u0a82 \u0aab\u0a95\u0acd\u0aa4 \u0aaa\u0abf\u0aa8 \u0a95\u0ab0\u0ac7\u0ab2\u0abe \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb - \u0aaa\u0abf\u0aa8 \u0aaa\u0a82\u0a95\u0acd\u0aa4\u0abf\u0a93 \u0ab0\u0ab9\u0ac7 \u0a9b\u0ac7."]\n' +
  '  });\n';

let body = fs.readFileSync(cwd + '/' + cur[1], 'utf8');
if (body.indexOf('Round 13020 (w2)') >= 0) {
  // Second run, the one land.py makes inside the lock. Two shapes arrive here: the bundle was edited AND renamed (done), or
  // it was edited and the relink never happened (not done - fall through to the relink with the edits skipped). The plan the
  // first run printed is in the patch module; if index.html already names that renamed bundle, reprint the plan and touch
  // nothing, so two runs print the same plan and the same patch hash.
  const modPath = cwd + '/scripts/patch-13020.py';
  if (fs.existsSync(modPath)) {
    const decl = fs.readFileSync(modPath, 'utf8').split('\n')
      .map(function (l) { return /^(?:WHOLEFILE|BASEFILE)_\d+ = "([^"]+)"/.exec(l); })
      .filter(Boolean)
      .map(function (m) { const p2 = m[1].split(' '); return { path: p2[0], before: p2[1], after: p2[2] || p2[1] }; });
    const planned = decl.filter(function (d) { return d.after !== 'absent'; }).map(function (d) { return d.path; });
    const plannedDel = decl.filter(function (d) { return d.after === 'absent'; }).map(function (d) { return d.path; });
    // The module never declares itself; the first run's plan carries it, so the reprinted plan does too.
    if (planned.indexOf('scripts/patch-13020.py') < 0) planned.push('scripts/patch-13020.py');
    if (decl.length) {
      console.log('prep: the tree already carries this round, renamed and all; reprinting the first run\'s plan');
      console.log('base ' + base);
      console.log('files ' + planned.join(' '));
      console.log('delete ' + plannedDel.join(' '));
      console.log('patch scripts/patch-13020.py');
      process.exit(0);
    }
    console.log('prep: the round is in the bundle but the relink never happened - relinking, not re-editing');
  } else {
    console.log('prep: the round is in the bundle but there is no patch module yet - relinking');
  }
} else {
  if (cur[1] !== old[1]) throw new Error('the base names ' + old[1] + ' but the tree names ' + cur[1] + ' and carries no round marker - refusing to guess');
  if (body.split(OLD_LINE).length - 1 !== 1) throw new Error('the Clear watched no-op line is not in app-1 exactly once');
  if (body.split(ANCHOR).length - 1 !== 1) throw new Error('the clearPlayedBtn anchor is not in app-1 exactly once');
  body = body.replace(OLD_LINE, NEW_LINE).replace(ANCHOR, ASSIGN + ANCHOR);
  fs.writeFileSync(cwd + '/' + cur[1], body);
  execSync('node --check ' + JSON.stringify(cwd + '/' + cur[1]), { stdio: 'inherit' });
  console.log('prep: the chip names the lock, and the sentence has its rows next to it');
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

const NOTE_HEAD = '## Round 13020 (w2): the queue\'s Clear watched names the lock\n';
const NOTE = NOTE_HEAD + `
The queue's **Clear watched** chip keeps pinned rows and removes the unpinned ones above the playing video. When the only
rows above the playing video were pinned it kept every one of them, counted \`n = 0\`, and answered "No watched videos before
the current one." - the sentence it gives for an empty queue - with two watched rows still on screen.

Measured on the base (\`d0a9111\`), queue of three, the third playing, the first two pinned and watched: the chip printed
\`{"line":"No watched videos before the current one.","notes":[]}\` and the queue came back unchanged. Nothing was lost; the
sentence told the person the rows they could see were not there, which is the one thing this card's clean-up chips are not
allowed to say.

The card has five clean-up chips that can hit a pinned-only queue. Two already name the lock in the family's words: **Clear
upcoming** ("Only pinned videos upcoming - pinned rows stay.") and **Keep next 10** ("Only pinned videos past the kept ten -
pinned rows stay."). **Drop Shorts** and **Drop 30+ min** carried the same hole and round 13017 in this hour's sweep gives
them the pin sentence. This round is the fifth and last: **Clear watched** now says "Only pinned videos before this one -
pinned rows stay." when pins are all that stands before the playing row.

The repair is one branch in the handler that already computes the kept pins: when \`n <= 0\` and \`keptPin.length\` the chip
names the lock instead of the empty sentence; with nothing above the playing row at all it keeps saying "No watched videos
before the current one." The new sentence sits with the dictionary (\`Object.assign(TR_MSG, ...)\`) beside the chip that says
it, with its Hindi and Gujarati rows, so it answers cold like every other sentence in the page. The count, the undo, the
qAfter bookkeeping and the removal path are untouched.

Guard: \`tests/round13020-the-queue-clear-watched-names-the-lock.browser.cjs\` loads a real playing row through the fake player
and holds three states in one file. Red on the base at the pinned queue, with the empty sentence quoted above; green with the
repair. Control 1: two unpinned watched rows above the playing one are still removed, the chip still says "2 watched videos
removed", and only the playing row is left. Control 2: with nothing above the playing row the chip still says "No watched
videos before the current one." - the real message is not swallowed by the new one.

The general form, and the reason this is a sweep and not five separate fixes: a chip that protects a row (pin, keep) and a
count that ignores the protection will answer "nothing here" over rows the person can see. Every chip in a card that keeps
rows has to say it kept them.
`;
{
  const notePath = cwd + '/docs/lane-notes/w2.md';
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_HEAD) >= 0) console.log('prep: w2.md already carries this section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + '\n' + NOTE); console.log('prep: appended the section to docs/lane-notes/w2.md'); }
}

const files = ['index.html', now[1], 'scripts/bundles.manifest', 'docs/lane-notes/w2.md',
  'scripts/prep-13020.cjs', 'scripts/land-13020.sh',
  'tests/round13020-the-queue-clear-watched-names-the-lock.browser.cjs', 'scripts/patch-13020.py'];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13020.py'; }).concat([old[1]]);
execSync('python3 scripts/mkpatch.py scripts/patch-13020.py ' + JSON.stringify(base) + ' ' + moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old[1]);
console.log('patch scripts/patch-13020.py');
