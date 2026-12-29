// Round 12856 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Every edit is applied
// by pattern and is idempotent, so a second run on an already-prepared tree changes nothing.
//
// The defect: eight announcements printed a video's stored title instead of the name the person gave it, so a renamed
// video was announced by its old name at the moment it started playing. Measured: a queue row stored as Old later title and
// named Later lecture was announced as Shuffle play: Old later title.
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

const E = [
  ['toast(T("Shuffle play: ") + (lib.queue[idx].title || lib.queue[idx].id));',
   '/* Round 12856 (playlists lane): the announcements printed the stored title, so a renamed video was announced by its old name. */ toast(T("Shuffle play: ") + (customName480(lib.queue[idx].id) || lib.queue[idx].title || lib.queue[idx].id));', 1],
  ['toast(T("Surprise! Playing: ") + (pick.title || pick.id));',
   'toast(T("Surprise! Playing: ") + (customName480(pick.id) || pick.title || pick.id));', 4],
  ['toast(T("Watch later") + ": " + (pick.title || pick.id));',
   'toast(T("Watch later") + ": " + (customName480(pick.id) || pick.title || pick.id));', 1],
  ['(cand.title || cand.id));', '(customName480(cand.id) || cand.title || cand.id));', 1],
  ['toast(T("Playing a random pick:") + " " + (it.title || it.id));',
   'toast(T("Playing a random pick:") + " " + (customName480(it.id) || it.title || it.id));', 1],
];

if (s.indexOf('customName480(lib.queue[idx].id)') >= 0 && s.indexOf('customName480(pick.id)') >= 0) {
  console.log('prep: the announcements already ask customName480 first');
} else {
  let added = 0;
  for (const [o, n, want] of E) {
    const c = s.split(o).length - 1;
    if (c !== want) throw new Error('a toast site was found ' + c + ' times, expected ' + want + ': ' + o.slice(0, 60));
    s = s.split(o).join(n);
    added += want;
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  const calls = (s.match(/customName480\(/g) || []).length;
  console.log('prep: ' + added + ' announcements ask customName480 first; the app now asks it in ' + calls + ' places, one of them its own definition');
}

const NOTE_TITLE = '## Round 12856 - the announcements use the name the app uses';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The rule from round 10093 - one video has one name, and every path that prints a title asks `customName480` first - was\n' +
'applied to the lists, the exports, the panels and the copy. It was not applied to the announcements, which print a video\n' +
'at the moment it starts: eight toast sites read the stored title straight off the row.\n\n' +
'Measured on the tip: a queue row whose stored title is "Old later title" and whose name is "Later lecture". Pressing\n' +
'Shuffle play announced "Shuffle play: Old later title", and the queue\'s Surprise me announced "Playing a random pick: Old\n' +
'stored title". The rest of the app calls that video "Later lecture" on the same screen.\n\n' +
'The eight sites, all reachable with a renamed video in hand because each names a video the person already holds and is\n' +
'about to play: Shuffle play; Surprise! Playing (four sites, three of them different entry points that share the sentence);\n' +
'Watch later; Next up from search; Playing a random pick. None is excluded - I looked for one that could not fire with a\n' +
'renamed video and did not find it.\n\n' +
'The repair is the same one expression in each: `customName480(id) || title || id`. No new T() keys.\n\n' +
'The guard is `tests/round12856-the-announcements-use-the-name-the-app-uses.browser.cjs`. It renames a video that is in the\n' +
'queue, presses Shuffle play and the queue\'s Surprise me, and reads the toast each time. Red on the base on\n' +
'"Shuffle play: Old later title", green with the repair.\n';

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
    const total = t.match(/^(\d+) sections in all/m);
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for playlists.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1) + ', and the total rose with it');
  } else console.log('prep: the lane-notes index already counts the round\'s section');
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
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/playlists.md',
  'scripts/prep-12856.cjs',
  'scripts/land-12856.sh',
  'tests/round12856-the-announcements-use-the-name-the-app-uses.browser.cjs',
  'scripts/patch-12856.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12856.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12856.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12856.py');
