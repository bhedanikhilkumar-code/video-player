// Round 13393 (playlists lane): the favourites card's "Queue unwatched" chip names the videos the 50-video cap kept out.
//
// One press adds every unwatched favourite to the queue; past 50 the rest are dropped and the card said only how many. This
// names the first one and counts the rest, in the app's own words, so a person can tell which videos did not go in without
// scrolling two lists. One path, the shape the other list-to-list adders can copy.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
quiet('git reset --hard origin/main');
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const HELPER = `  /* Round 13393 (playlists lane): the favourites card's "Queue unwatched" chip stops at the 50-video queue cap and used to
     say only how many videos it kept out. A count tells a person the size of the loss and not its shape, so the row that did
     not go in is named - the app's own title rule first (the custom name, then the row's title) - and the rest are counted. */
  function queueLeftOutNamed13393(items) {
    var nameOf = function (it) {
      var custom = (typeof customName480 === "function" && it && it.id) ? customName480(it.id) : "";
      return custom || (it && it.title) || (it && it.id) || "";
    };
    var first = nameOf(items[0]);
    var rest = items.length - 1;
    if (!rest) return first + " " + T("left out - the queue holds 50 videos.");
    return T("{name} and {n} more left out - the queue holds 50 videos.").replace("{name}", first).replace("{n}", String(rest));
  }
`;
const TR_KEY = '"left out - the queue holds 50 videos.": [';
const TR_ROW = '"{name} and {n} more left out - the queue holds 50 videos.": ["{name} और {n} और छोड़े गए - कतार में 50 वीडियो ही रहते हैं.", "{name} અને {n} વધુ બાકી રહ્યા - કતારમાં 50 વીડિયો જ રહે છે."],';

if (s.indexOf('function queueLeftOutNamed13393(') >= 0) {
  console.log('prep: the chip already names what it kept out');
} else {
  const START = 'favQueueUnwBtn.addEventListener("click", function () {';
  const END = 'if (leftOut) showLibErr(queueLeftOut9414(leftOut));';
  const at = s.indexOf(START);
  if (at < 0) throw new Error('the Queue unwatched handler was not found');
  const end = s.indexOf(END, at);
  if (end < 0) throw new Error('the handler\'s left-out line was not found');
  let seg = s.slice(at, end + END.length);
  const edits = [
    ['leftOut = 0;', 'leftOut = 0, leftOutItems13393 = [];'],
    ['{ leftOut++; return; }', '{ leftOut++; leftOutItems13393.push(it); return; }'],
    [END, 'if (leftOut) showLibErr(queueLeftOutNamed13393(leftOutItems13393));'],
  ];
  for (const [o, n] of edits) {
    const c = seg.split(o).length - 1;
    if (c !== 1) throw new Error('an edit inside the handler was found ' + c + ' times, expected 1: ' + o.slice(0, 60));
    seg = seg.replace(o, n);
  }
  s = s.slice(0, at) + seg + s.slice(end + END.length);
  const helperAt = s.indexOf('var favQueueUnwBtn = $("favQueueUnwBtn");');
  if (helperAt < 0) throw new Error('the chip\'s own declaration was not found');
  s = s.slice(0, helperAt) + HELPER + s.slice(helperAt);
  const trAt = s.indexOf(TR_KEY);
  if (trAt < 0) throw new Error('the left-out translation row was not found');
  const trEnd = s.indexOf('],', trAt);
  if (trEnd < 0) throw new Error('the left-out translation row has no closing array');
  s = s.slice(0, trEnd + 2) + '\n    ' + TR_ROW + s.slice(trEnd + 2);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the Queue unwatched chip names what it kept out');
}

// The release this round cuts: one minor step above whatever the base carries, patch pinned at 0.
{
  const pkgPath = cwd + '/package.json';
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
  if (!m) throw new Error('package.json version is not x.y.z: ' + pkg.version);
  const minorNext = Number(m[2]) + 1;
  const want = minorNext > 9 ? (Number(m[1]) + 1) + '.0.0' : m[1] + '.' + minorNext + '.0';
  for (const rel of ['package.json', 'package-lock.json']) {
    const fp = cwd + '/' + rel;
    let t = fs.readFileSync(fp, 'utf8');
    const hits = t.split('"version": "' + pkg.version + '"').length - 1;
    if (!hits) { console.log('prep: ' + rel + ' does not carry ' + pkg.version); continue; }
    fs.writeFileSync(fp, t.split('"version": "' + pkg.version + '"').join('"version": "' + want + '"'));
    console.log('prep: ' + rel + ' version ' + pkg.version + ' -> ' + want + ' (' + hits + ' place(s))');
  }
}

const NOTE_TITLE = '## Round 13393 - the favourites queue chip names the videos the cap kept out';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'One press on the favourites card\'s "Queue unwatched" chip adds every unwatched favourite to the queue and stops at the\n' +
'50-video cap. The videos past the cap were dropped, and the card said only how many - a count tells a person the size of\n' +
'the loss and not its shape, so the way to find out which ones did not go in was to scroll the two lists and compare.\n\n' +
'The change is one path: the rows the cap keeps out are collected and the sentence names the first one and counts the rest,\n' +
'using the app\'s own title rule (the custom name, then the row\'s title). One left out keeps the sentence the card already\n' +
'had; more than one reads "{name} and {n} more left out - the queue holds 50 videos."\n\n' +
'Reading, before and after, on a queue of 49 with three unwatched favourites: one video goes in and the line under the card\n' +
'goes from "2 left out - the queue holds 50 videos." to "<the first title> and 1 more left out - the queue holds 50 videos."\n\n' +
'The other list-to-list adders still count - the Watch later chips, the playlist adders and the shuffle fills - because each\n' +
'carries a different row shape and the title rule has to be applied per path. This one proves the pattern for them.\n\n' +
'Guard: `tests/round13393-the-favourites-queue-chip-names-what-it-kept-out.browser.cjs`. Red on the base on the named\n' +
'sentence, green with the repair.\n';

{
  const notePath = cwd + '/docs/lane-notes/playlists.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/playlists.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/playlists.md'); }
}
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[playlists\.md\]\(lane-notes\/playlists\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the playlists row was not found in the lane-notes index');
  const want = '| [playlists.md](lane-notes/playlists.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for playlists.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1));
  } else console.log('prep: the lane-notes index already counts the round\'s section');
}
{
  const led = cwd + '/rounds/NUMBERS.md';
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const row = '| 13393 | queue | ' + day + ' | Round 13393 (playlists): the favourites queue chip names the videos the cap kept out |';
  const have = fs.readFileSync(led, 'utf8');
  if (have.indexOf('| 13393 | queue |') < 0) {
    fs.writeFileSync(led, have.replace(/\s*$/, '\n') + row + '\n');
    console.log('prep: added the ledger row for 13393');
  } else console.log('prep: rounds/NUMBERS.md already carries the row for 13393');
}
let newBundle = currentBundle;
{
  const body = fs.readFileSync(file, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === currentBundle) console.log('unchanged: ' + currentBundle + ' already carries the hash of its content');
  else {
    fs.writeFileSync(cwd + '/' + want, body);
    fs.unlinkSync(file);
    const html2 = fs.readFileSync(cwd + '/index.html', 'utf8');
    if (html2.indexOf('"' + currentBundle + '"') < 0) throw new Error('index.html does not point at ' + currentBundle);
    fs.writeFileSync(cwd + '/index.html', html2.replace('"' + currentBundle + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      if (parts[0] === currentBundle) return want + ' ' + want.split('.')[1];
      return line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    console.log('renamed ' + currentBundle + ' -> ' + want + ' and relinked index.html');
    console.log('recorded ' + want + ' in scripts/bundles.manifest');
    newBundle = want;
  }
}
const namedBundle = bundleName();
if (namedBundle !== newBundle) throw new Error('index.html names ' + namedBundle + ' but the rename produced ' + newBundle);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
  if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
  fs.unlinkSync(f); console.log('prep: removed stray ' + f);
}

const files = [
  'index.html',
  'package.json',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'rounds/NUMBERS.md',
  'docs/lane-notes/playlists.md',
  'scripts/prep-13393.cjs',
  'scripts/land-13393.sh',
  'tests/round13393-the-favourites-queue-chip-names-what-it-kept-out.browser.cjs',
  'scripts/patch-13393.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13393.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-13393.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-13393.py');
