// Round 12822 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Every edit is applied
// by pattern and is idempotent, so a second run on an already-prepared tree changes nothing.
//
// The defect: two playlist panels and one export printed the stored title instead of the name the person gave the
// video. The lane's rule since round 10093 is that one video has one name and every path that prints a title asks
// customName480 first; the Compare panel, the Session run sheet and the browser-bookmarks export were the paths that
// did not. Measured: a video named My lecture is called that by window.customName480 and by the card, and was printed
// as its stored title in all three.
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
  ['        items.forEach(function (x) { var li = document.createElement("li"); li.textContent = x.title || titleFor(x.id) || x.id; ul.appendChild(li); });',
   '        // Round 12822 (playlists lane): one video has one name. This panel printed the stored title, so a video the\n        // person had renamed was called one thing on the card and another in the comparison.\n        items.forEach(function (x) { var li = document.createElement("li"); li.textContent = customName480(x.id) || x.title || titleFor(x.id) || x.id; ul.appendChild(li); });',
   'the Compare panel group rows'],
  ['name.textContent=x.title||titleFor(x.id)||x.id',
   'name.textContent=customName480(x.id)||x.title||titleFor(x.id)||x.id',
   'the Session run sheet row name'],
  ['esc(x.title || titleFor(x.id) || x.id)',
   'esc(customName480(x.id) || x.title || titleFor(x.id) || x.id)',
   'the bookmarks export link text'],
];

if (s.indexOf('li.textContent = customName480(x.id)') >= 0 && s.indexOf('name.textContent=customName480(x.id)') >= 0 && s.indexOf('esc(customName480(x.id)') >= 0) {
  console.log('prep: all three paths already ask customName480 first');
} else {
  for (const [o, n, name] of E) {
    if (s.split(o).length - 1 !== 1) throw new Error(name + ' was not found exactly once');
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  const calls = (s.match(/customName480\(/g) || []).length;
  console.log('prep: the Compare panel, the Session run sheet and the bookmarks export ask customName480 first; the app now asks it in ' + calls + ' places, one of them its own definition');
}

const NOTE_TITLE = '## Round 12822 - one video has one name in the panels and the export too';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The lane\'s rule since round 10093 is that one video has one name: every path that prints a title asks `customName480`\n' +
'first. Six rounds applied it - the rows and labels (10093), the text and JSON exports (11791, 11800), Copy list (11813),\n' +
'the playlist search (12614), the all-playlists chips (12733) - and three paths in this seam still printed the stored\n' +
'title.\n\n' +
'Measured on the tip: two playlists holding videos the person had named "My lecture" and "Other lecture". The app\'s own\n' +
'answer for the first is "My lecture" (`window.customName480`, the helper exposed at load for exactly this). The Compare\n' +
'panel printed "Stored gym title" and "Stored hindi title", the Session run sheet printed "Stored gym title", and the\n' +
'browser-bookmarks export wrote the stored title into its links. The card and every list called that video "My lecture"\n' +
'while these three called it something else on the same screen.\n\n' +
'The repair is the expression every other path uses - `customName480(x.id) || x.title || titleFor(x.id) || x.id` - in the\n' +
'Compare panel\'s group builder, the run sheet\'s row name, and the bookmarks export\'s link text. No new T() keys.\n\n' +
'The count, so the next path has a number to beat: the app now asks `customName480` in 74 places including its own\n' +
'definition - 73 call sites, three of them added here. The rule kept being re-found by hand because nothing enforces it\n' +
'at one place; the count is the closest thing to an enforcement this lane can leave behind, so a path that prints a\n' +
'title without asking should be checked against it rather than against memory.\n\n' +
'The guard is `tests/round12822-the-video-keeps-its-name-in-the-panels-and-the-export.browser.cjs`. It names a video, then\n' +
'reads the name off the Compare panel, the run sheet and the captured bookmarks file, and requires each to be the name\n' +
'the app itself reports. Red on the base on the Compare panel, green with the repair.\n';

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
  'scripts/prep-12822.cjs',
  'scripts/land-12822.sh',
  'tests/round12822-the-video-keeps-its-name-in-the-panels-and-the-export.browser.cjs',
  'scripts/patch-12822.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12822.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12822.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12822.py');
