// Round 12911 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the saved-moments card's one reason sentence read #lpVideo only, so a YouTube video open with no moments yet
// made the whole disabled row say "Load a video first." - the step the person had just taken.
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

const OLD = '      // the player\'s own open/closed state: the load path sets hidden = false and the close path sets it true again\n'
  + '      var v = document.getElementById("lpVideo");\n'
  + '      var loaded = !!(v && !v.hidden);\n'
  + '      return loaded ? "Save a moment first." : "Load a video first.";\n';
const NEW = '      // the player\'s own open/closed state: the load path sets hidden = false and the close path sets it true again\n'
  + '      var v = document.getElementById("lpVideo");\n'
  + '      /* Round 12911 (w11): a link is a video too. This read #lpVideo alone - the local-file player - so with a YouTube\n'
  + '         video open and no moments yet the whole row told the person "Load a video first.", the one step they had just\n'
  + '         taken. The app\'s own iframe variable is the link player: loadVideo builds it, and every path that opens a file\n'
  + '         removes it again, so "a video is open" is either player. */\n'
  + '      var loaded = !!(v && !v.hidden) || !!iframe;\n'
  + '      return loaded ? "Save a moment first." : "Load a video first.";\n';

if (s.indexOf('Round 12911 (w11): a link is a video too') >= 0) {
  console.log('prep: the reason already counts a link video');
} else {
  const c = s.split(OLD).length - 1;
  if (c !== 1) throw new Error('the edit site was found ' + c + ' times, expected 1');
  s = s.replace(OLD, NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the moments card counts a link video as a video');
}

const NOTE_TITLE = '## Round 12911 - the moments card\'s reason counts a link video as a video';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'The saved-moments card disables its count chips while the video has no moments, and every disabled chip carries one\n'
+ 'reason sentence (rounds 8407 and 8410). That sentence is a function of one fact - is a video open - and the function read\n'
+ '#lpVideo, the local-file player. A link plays in an iframe, so with a YouTube video open and no moments yet the whole row\n'
+ 'told the person "Load a video first.": Clear moments, the two shift chips, Random moment, Previous, Next, Copy list, Copy\n'
+ 'as chapters, Copy moments link and Moments to note.\n\n'
+ 'Measured on the base: link open and playing, two moments cleared to zero ("Moments cleared (2)" with Undo), and the row\n'
+ 'came back saying "Load a video first." while the video was on screen. With moments present the same row enabled and\n'
+ 'carried no reason at all, so the wrong sentence only ever appeared in the one state where a person is most likely to\n'
+ 'read it - a video just opened, nothing saved yet.\n\n'
+ 'The repair is the card\'s own question asked of both players: "a video is open" is either the file player or the app\'s\n'
+ 'own iframe variable, which loadVideo builds for a link and every path that opens a file removes again. The sentences\n'
+ 'themselves are unchanged and already have their Hindi and Gujarati rows, so nothing new needs translating.\n\n'
+ 'Guard: tests/round12911-the-moments-reason-counts-a-link-video.browser.cjs. Nothing open says "Load a video first."; a\n'
+ 'link open with no moments says "Save a moment first."; the control that sentence names is enabled. Red on the base on the\n'
+ 'middle step ("Load a video first." against "Save a moment first."), green with the repair.\n';

{
  const notePath = cwd + '/docs/lane-notes/w11.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/w11.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/w11.md'); }
}
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[w11\.md\]\(lane-notes\/w11\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the w11 row was not found in the lane-notes index');
  const want = '| [w11.md](lane-notes/w11.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    const total = t.match(/^(\d+) sections in all/m);
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for w11.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1) + ', and the total rose with it');
  } else console.log('prep: the lane-notes index already counts the round\'s section');
}
{
  const numPath = cwd + '/rounds/NUMBERS.md';
  const line = '| 12911 | w11 | 2026-12-20 | Round 12911 (w11): the moments card\'s reason counts a link video as a video |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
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

const TEST = 'tests/round12911-the-moments-reason-counts-a-link-video.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12911.cjs',
  'scripts/land-12911.sh',
  TEST,
  'scripts/patch-12911.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12911.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12911.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12911.py');
