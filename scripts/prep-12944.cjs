// Round 12944 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The twin of 12942 in the lyrics card: every lyrics save cut the text to 4000, so a longer lyric was shown in full,
// counted over the limit, and silently cut on the next keystroke under a "Lyrics saved" line.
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

const OLD = '    var v = b.value.slice(0, 4000), idFlush9332 = lyricsShown;\n';
const NEW = '    /* Round 12944 (w11): the twin of 12942, in the card next door. The box holds 4000 characters and the store cut every\n'
  + '       save to 4000 as well - so a longer lyric, which only a store written before the limit can hold (the box\'s own\n'
  + '       maxlength stops a person typing past it), was shown in full, counted "4501 / 4000", and then silently cut on the\n'
  + '       next keystroke under a "Lyrics saved" line. Measured on the base: 4500 characters, one character typed, the store\n'
  + '       holding 4000. The box is the limit; what it holds is what is saved. */\n'
  + '    var v = b.value, idFlush9332 = lyricsShown;\n';

if (s.indexOf('Round 12944 (w11): the twin of 12942') >= 0) {
  console.log('prep: the lyrics save already keeps what the box holds');
} else {
  const c = s.split(OLD).length - 1;
  if (c !== 1) throw new Error('the edit site was found ' + c + ' times, expected 1');
  s = s.replace(OLD, NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: a lyric longer than the limit is saved in full');
}

const NOTE_TITLE = '## Round 12944 - lyrics longer than the limit are kept, not silently cut';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'The twin of 12942, in the card next door, and found the same way: by driving the card and reading its counter and its\n'
+ 'saved line against the store. The lyrics box holds 4000 characters (its own maxlength), so a person cannot type past the\n'
+ 'limit; a longer lyric can still reach the box from a store written before the limit existed. The box showed it in full and\n'
+ 'the counter said "4501 / 4000", but every save cut it to 4000 - one more keystroke silently dropped 501 characters under a\n'
+ '"Lyrics saved" line. Measured on the base: 4500 characters, one character typed, the store holding 4000.\n\n'
+ 'The box is the limit now; what it holds is what is saved. The guard drives the long lyric and an ordinary short one, so the\n'
+ 'repair cannot be "save everything always" at the cost of the normal case.\n\n'
+ 'Where this family stops: the other .slice(0, 600) and .slice(0, 4000) sites in the app are inbound clamps - a backup\n'
+ 'restore, a chapter import, a note arriving from another device - and those are policy, not this defect: they cut data that\n'
+ 'arrives and nothing on screen claims otherwise. The defect is a save of what the box shows that cuts it while saying it was\n'
+ 'saved. Two of those existed (12942, this round) and both are gone.\n\n'
+ 'Guard: tests/round12944-lyrics-longer-than-the-limit-are-kept.browser.cjs. Red on the base on the edited long lyric (4000 in\n'
+ 'the store where 4501 were on screen), green with the repair.\n';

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
  const line = '| 12944 | w11 | 2026-12-20 | Round 12944 (w11): lyrics longer than the limit are kept, not silently cut |';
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

const TEST = 'tests/round12944-lyrics-longer-than-the-limit-are-kept.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12944.cjs',
  'scripts/land-12944.sh',
  TEST,
  'scripts/patch-12944.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12944.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12944.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12944.py');
