// Round 13608 (playlists lane): the Watch later card's "Queue unwatched" chip names the videos the 50-video queue cap kept out.
//
// One press adds every matching row to the queue; past 50 the rest are dropped and the card said only how many. This names
// the first one and counts the rest, in the app's own words, so a person can tell which videos did not go in without
// scrolling two lists. The helper is round 13393's, reused unchanged - same row shape, same sentence.
//
// Stack prep: no reset. A stack's rounds are cumulative, so this applies onto whatever tree it is given and answers with
// the commit it applied onto.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

// This prep and its guard live outside the tree, so a stack starts from a clean tree (an untracked probe file is dirt).
// The prep puts both where the round's commit carries them.
{
  fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13608.cjs'));
  const guardDst = path.join(root, 'tests', 'round13608-the-watch-later-queue-chip-names-what-it-kept-out.browser.cjs');
  fs.mkdirSync(path.dirname(guardDst), { recursive: true });
  fs.copyFileSync('/downloads/w12/stack/ready/guard-13608.browser.cjs', guardDst);
  console.log('prep: placed its own prep and guard in the tree');
}

const before = named();
const file = path.join(root, before);
let s = fs.readFileSync(file, 'utf8');
if (s.indexOf('queueLeftOutNamed13393(') < 0) throw new Error('the naming helper 13393 is not in this tree');

const START = "var laterQueueBtn = $(\"laterQueueBtn\");";
const END = "// Queue top rated from Watch later";
const at = s.indexOf(START);
if (at < 0) throw new Error('the chip\'s handler was not found: ' + START);
const stop = s.indexOf(END, at);
if (stop < 0 || stop <= at) throw new Error('the handler\'s end marker was not found after it: ' + END);
let seg = s.slice(at, stop);
const edits = [
  ['add = [], eligible = 0, leftOut = 0;', 'add = [], eligible = 0, leftOut = 0, leftOutItems = [];'],
  ['{ leftOut++; return; }', '{ leftOut++; leftOutItems.push(it); return; }'],
  ['if (leftOut) showLibErr(queueLeftOut9414(leftOut));', 'if (leftOut) showLibErr(queueLeftOutNamed13393(leftOutItems));'],
];
for (const [o, nw] of edits) {
  const c = seg.split(o).length - 1;
  if (c !== 1) throw new Error('an edit inside the handler was found ' + c + ' times, expected 1: ' + o.slice(0, 60));
  seg = seg.replace(o, nw);
}
s = s.slice(0, at) + seg + s.slice(stop);
fs.writeFileSync(file, s);
execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
console.log('prep: laterQueueBtn names what it kept out');

// The bundle's name is the hash of its content: rename, repoint the page, record it.
const want = 'app-1.' + crypto.createHash('sha1').update(fs.readFileSync(file, 'utf8')).digest('hex').slice(0, 10) + '.js';
if (want === before) throw new Error('the bundle name did not change after an edit: ' + before);
fs.writeFileSync(path.join(root, want), fs.readFileSync(file, 'utf8'));
fs.unlinkSync(file);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (html.indexOf('"' + before + '"') < 0) throw new Error('index.html does not point at ' + before);
fs.writeFileSync(path.join(root, 'index.html'), html.replace('"' + before + '"', '"' + want + '"'));
const manPath = path.join(root, 'scripts', 'bundles.manifest');
const man = fs.readFileSync(manPath, 'utf8').split('\n').map((line) => {
  const parts = line.trim().split(' ');
  if (parts[0] === before) return want + ' ' + want.split('.')[1];
  return line;
}).join('\n');
fs.writeFileSync(manPath, man);
if (named() !== want) throw new Error('index.html names ' + named() + ' but the rename produced ' + want);
console.log('prep: renamed ' + before + ' -> ' + want + ', repointed index.html and the manifest');

// The lane note: this round's own section, and the index row that counts it.
const NOTE_TITLE = '## Round 13608 - the Watch later queue chip names the videos the cap kept out';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'One press on the Watch later card\'s "Queue unwatched" chip adds every matching row to the queue and stops at the 50-video cap. The rows past the cap were\n' +
'dropped, and the card said only how many - a count tells a person the size of the loss and not its shape, so finding out\n' +
'which videos did not go in meant scrolling the queue and the list and comparing them.\n\n' +
'The change is one path: the rows the cap keeps out are collected and the sentence names the first one and counts the rest,\n' +
'using the app\'s own title rule (the custom name, then the row\'s title), through round 13393\'s helper. One left out keeps\n' +
'the sentence the card already had; more than one reads "{name} and {n} more left out - the queue holds 50 videos."\n\n' +
'Reading, before and after, on a queue of 49 with three matching rows: one video goes in, the queue reaches 50, and the\n' +
'line under the card goes from "2 left out - the queue holds 50 videos." to "Late Two and 1 more left out - the queue holds 50 videos."\n\n' +
'A stack condition this round paid for: a round whose commit removes a file present at the base must name that file in its\n' +
'own patch module. Without it the gate refuses with "a removed line is not authored by any patch script" and lists every removed\n' +
'line, which reads as the stack being unauthorisable. Rounds after it need not, because the bundles they replace exist in neither\n' +
'the base nor the final tree.\n\n' +
'Guard: `tests/round13608-the-watch-later-queue-chip-names-what-it-kept-out.browser.cjs`. Red on the base on the named sentence, green with the repair.\n';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/queue.md');
  } else console.log('prep: docs/lane-notes/queue.md already carries the round\'s section');
}
{
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  const wantRow = '| [queue.md](lane-notes/queue.md) | ' + (Number(m[1]) + 1) + ' |';
  t = t.replace(m[0], wantRow);
  fs.writeFileSync(idx, t);
  console.log('prep: the lane-notes index row for queue.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1));
}
{
  // A stack commits from precomputed blobs, so the landing cannot move the index's total sentence after the preps have run -
  // the prep that raises a row writes the total too. One round, one row, one section: the total moves by one.
  const idxPath = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idxPath, 'utf8');
  const tm = t.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  t = t.replace(tm[0], 'The rows above sum to ' + (Number(tm[1]) + 1) + ' sections');
  fs.writeFileSync(idxPath, t);
  console.log('prep: the index total moved from ' + tm[1] + ' to ' + (Number(tm[1]) + 1));
}

// This round's own version: one minor step above the base, patch at 0, stepped past any version whose tag is already on
// origin. Single landings each carry their own bump (the stack's single bump lived in its last round; this is the singles path).
{
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
  if (!m) throw new Error('package.json version is not x.y.z: ' + pkg.version);
  const step = (v) => { const p = v.split('.').map(Number); return p[1] + 1 > 9 ? (p[0] + 1) + '.0.0' : p[0] + '.' + (p[1] + 1) + '.0'; };
  const tagTaken = (v) => {
    const p = v.split('.');
    const out = execFileSync('git', ['ls-remote', '--tags', 'origin', 'v' + p[0] + '.' + p[1]], { cwd: root, encoding: 'utf8' });
    return out.trim().length > 0;
  };
  let bumped = step(pkg.version);
  for (let guard = 0; tagTaken(bumped) && guard < 20; guard++) bumped = step(bumped);
  fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace('"version": "' + pkg.version + '"', '"version": "' + bumped + '"'));
  console.log('prep: package.json version ' + pkg.version + ' -> ' + bumped);
}

const files = ['index.html', 'app-1.*.js', 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest', 'docs/lane-notes.md',
  'docs/lane-notes/queue.md', 'scripts/prep-13608.cjs', 'tests/round13608-the-watch-later-queue-chip-names-what-it-kept-out.browser.cjs', 'scripts/patch-13608.py'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', want, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest', 'docs/lane-notes.md', 'docs/lane-notes/queue.md',
  'scripts/prep-13608.cjs', 'tests/round13608-the-watch-later-queue-chip-names-what-it-kept-out.browser.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13608.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete app-1.*.js');
console.log('patch scripts/patch-13608.py');
