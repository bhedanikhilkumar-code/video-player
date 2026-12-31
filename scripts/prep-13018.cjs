// Round 13018 (w2): re-apply onto the tree it is given and print the plan land.py's --prep reads. No fetch, no reset.
//
// The defect: every tidy-up chip in Recently watched that skips a kept (pinned) row names the pin when the pin is all that is
// in the way - Clear history, Remove older, Clear this day, Remove quick opens. Clear watched keeps the pinned finished rows,
// counts only the unpinned ones, and on a count of zero said "No finished videos in history." while they sat there, kept.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const html = () => fs.readFileSync(cwd + '/index.html', 'utf8');
const named = (n) => (html().match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
const old = { 1: named(1) };

// Round 13018, receiving lane (w19): this prep is not re-run safe as written. land.py runs --prep a second time on the tree
// the first run produced, and on that run index.html already names the renamed bundle - so the second run regenerates the
// patch against the changed file and plans to DELETE the bundle the page loads. The marker check below makes the second run
// print the first run's plan and touch nothing.
if (fs.existsSync(cwd + '/' + old[1]) && fs.readFileSync(cwd + '/' + old[1], 'utf8').indexOf('pinOnly13018') >= 0 && fs.existsSync(cwd + '/scripts/patch-13018.py')) {
  const mod = fs.readFileSync(cwd + '/scripts/patch-13018.py', 'utf8');
  const m = /app-1\.[0-9a-f]{10}\.js [0-9a-f]{64} absent/.exec(mod);
  if (!m) throw new Error('prepared tree, but the patch names no removed bundle');
  const orig = m[0].split(' ')[0];
  console.log('prep: already applied, plan unchanged');
  console.log('base ' + base);
  console.log('files index.html ' + old[1] + ' scripts/bundles.manifest docs/lane-notes/w2.md scripts/prep-13018.cjs scripts/land-13018.sh tests/round13018-the-history-clear-names-the-pin.browser.cjs scripts/patch-13018.py');
  console.log('delete ' + orig);
  console.log('patch scripts/patch-13018.py');
  process.exit(0);
}
if (!old[1]) throw new Error('index.html does not name app-1');
const file = cwd + '/' + old[1];
let s = fs.readFileSync(file, 'utf8');

const KEY = '"No finished videos in history.":';
const NEW_KEY = '"Every finished row is pinned - unpin one first.":';
const OLD_CODE =
'    var keep = lib.hist.filter(function (x) { return !(x && x.done === true) || x.keep320 === true; });\n' +
'    var n = snap.length - keep.length;\n' +
'    if (!n) { showLibErr(T("No finished videos in history.")); return; }';
const NEW_CODE =
'    var keep = lib.hist.filter(function (x) { return !(x && x.done === true) || x.keep320 === true; });\n' +
'    var n = snap.length - keep.length;\n' +
'    // Round 13018 (w2): the kept rows are counted before the answer, so a pin that is the only thing in the way is named\n' +
'    // rather than read as an empty list - the same way Clear history, Remove older, Clear this day and Remove quick opens\n' +
'    // already answer in this card.\n' +
'    var pinOnly13018 = snap.filter(function (x) { return x && x.done === true && x.keep320 === true; }).length;\n' +
'    if (!n) { showLibErr(T(pinOnly13018 > 0 ? "Every finished row is pinned - unpin one first." : "No finished videos in history.")); return; }';
const ROW =
'\n    // Round 13018 (w2): the pin is named by every other history tidy-up chip; this one said the list was empty instead.\n' +
'    "Every finished row is pinned - unpin one first.": ["\u0939\u0930 \u092a\u0942\u0930\u0940 \u0926\u0947\u0916\u0940 \u092a\u0902\u0915\u094d\u0924\u093f \u092a\u093f\u0928 \u0915\u0940 \u0939\u0941\u0908 \u0939\u0948 - \u092a\u0939\u0932\u0947 \u090f\u0915 \u0905\u0928\u092a\u093f\u0928 \u0915\u0930\u0947\u0902.", "\u0aa6\u0ab0\u0ac7\u0a95 \u0aaa\u0ac2\u0ab0\u0ac0 \u0a9c\u0acb\u0aaf\u0ac7\u0ab2\u0ac0 \u0aaa\u0a82\u0a95\u0acd\u0aa4\u0abf \u0aaa\u0abf\u0aa8 \u0aa5\u0aaf\u0ac7\u0ab2\u0ac0 \u0a9b\u0ac7 - \u0aaa\u0ab9\u0ac7\u0ab2\u0abe \u0a8f\u0a95 \u0a85\u0aa8\u0aaa\u0abf\u0aa8 \u0a95\u0ab0\u0acb."],';

if (s.indexOf('pinOnly13018') >= 0) {
  console.log('prep: the history Clear watched already counts its kept rows');
} else {
  if (s.split(OLD_CODE).length - 1 !== 1) throw new Error('the Clear watched handler was not found exactly once');
  if (s.indexOf(NEW_KEY) >= 0) throw new Error('the new sentence is already in the tree but the handler is not - refusing');
  const i = s.indexOf(KEY);
  if (i < 0 || s.split(KEY).length - 1 !== 1) throw new Error('the sentence this round sits beside was not found exactly once');
  const eol = s.indexOf('\n', i);
  s = s.slice(0, eol) + ROW + s.slice(eol);
  s = s.replace(OLD_CODE, NEW_CODE);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the history Clear watched names the pin when the pin is all that is in the way');
}

const NOTE_HEAD = '## Round 13018 (w2): the history Clear watched names the pin, not an empty list\n';
const NOTE = NOTE_HEAD + `
Every tidy-up chip in Recently watched that skips a kept (pinned) row already says so when the pin is the only thing in the way:
Clear history answers "Every row in history is pinned - unpin one first.", Remove older "Every old row is pinned - unpin one
first.", Clear this day "That day only has kept rows - unpin them first.", Remove quick opens "The quick opens are all pinned -
unpin them first." Clear watched was the one that did not. It keeps the pinned finished rows (\`x.keep320 === true\`), counts
only the unpinned ones, and on a count of zero said "No finished videos in history." while two finished rows sat in the list,
both kept.

Measured on the tree before this round, 390x844, a history of two finished rows both kept: the chip answered "No finished videos
in history." and both rows were still there. With one unkept finished row and one kept one it still says "1 finished video
removed from history" and leaves the kept row, which the repair must not change.

The repair counts the kept finished rows before it answers and says the sentence its siblings say: "Every finished row is
pinned - unpin one first.", with its Hindi and Gujarati rows beside the old key in the wording the siblings use.

Guard: \`tests/round13018-the-history-clear-names-the-pin.browser.cjs\`. Red on the base on "the chip does not say there is no
finished video while two finished rows sit in the list", green with the repair. Controls: the real removal still says "1 finished
video removed from history" and leaves only the kept row; a history with nothing finished still says "No finished videos in
history.".

The general form: a chip that protects a row and a count that ignores the protection disagree the moment the protection is the
only thing standing in the way - and the answer it gives then is a sentence about an empty list, which is the one thing the
person can see is untrue.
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
  'scripts/prep-13018.cjs', 'scripts/land-13018.sh',
  'tests/round13018-the-history-clear-names-the-pin.browser.cjs', 'scripts/patch-13018.py'];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13018.py'; }).concat([old[1]]);
execSync('python3 scripts/mkpatch.py scripts/patch-13018.py ' + JSON.stringify(base) + ' ' + moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old[1]);
console.log('patch scripts/patch-13018.py');
