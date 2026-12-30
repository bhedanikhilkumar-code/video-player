// Round 12935 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The twin of 12934: the timed-notes finder searched the video title only, while its rows show titleFor or "Video <id>".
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

const OLD = '        var vt = window.__vpFoldHi(titleFor(id) || "");\n';
const NEW = '        /* Round 12935 (w11): the twin of round 12934. The row below shows titleFor or "Video <id>", and this line searched\n'
  + '           the title alone - so typing the name the row itself displayed answered "No timed notes match.". It searches\n'
  + '           the label it shows now, the one the moments finder (12934) and the global finder already use. */\n'
  + '        var vt = window.__vpFoldHi(titleFor(id) || (T("Video ") + id));\n';

if (s.indexOf('Round 12935 (w11): the twin of round 12934') >= 0) {
  console.log('prep: the timed-notes finder already searches the name it shows');
} else {
  const c = s.split(OLD).length - 1;
  if (c !== 1) throw new Error('the edit site was found ' + c + ' times, expected 1');
  s = s.replace(OLD, NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the timed-notes finder searches the name it shows');
}

const NOTE_TITLE = '## Round 12935 - the timed-notes finder searches the name it shows';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'The twin of round 12934. "Find in all timed notes" searched each note\'s text and the video\'s title, while its own rows\n'
+ 'show titleFor or "Video <id>" - so for a video the app has no title for, typing the name the row displayed answered "No\n'
+ 'timed notes match." Measured on the base: a timed note saved for a video with no title, the row reading "Video\n'
+ 'zzz111yyy22 - 0:07 bridge line", and the id finding nothing.\n\n'
+ 'Both finders use the label they show now, which is what the global finder has always done - this was never a new\n'
+ 'convention, just two places that missed the one the app already had. With 12934 this is two finders repaired; the global\n'
+ 'finder needed nothing. If a third surface turns up with the title-only line, that is the point to stop and make one shared\n'
+ 'label function, and this note is where that count starts.\n\n'
+ 'Guard: tests/round12935-the-timed-notes-finder-searches-the-name-it-shows.browser.cjs. Text, title and id all find; a real\n'
+ 'miss still misses. Red on the base on the id search, green with the repair.\n';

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
  const line = '| 12935 | w11 | 2026-12-20 | Round 12935 (w11): the timed-notes finder searches the name it shows |';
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

const TEST = 'tests/round12935-the-timed-notes-finder-searches-the-name-it-shows.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12935.cjs',
  'scripts/land-12935.sh',
  TEST,
  'scripts/patch-12935.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12935.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12935.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12935.py');
