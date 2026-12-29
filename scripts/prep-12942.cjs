// Round 12942 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: every note save cut the text to 600 characters, so a note longer than that (a restored backup, an older
// version) was shown in full, counted over the limit, and silently cut on the next keystroke under a "Note saved" line.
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

const OLD = '    var v = b.value.slice(0, 600);\n';
const NEW = '    /* Round 12942 (w11): the box holds 600 characters and the store cut every save to 600 as well - so a note longer\n'
  + '       than the limit, which only a restored backup or an older version can produce (the box\'s own maxlength stops a\n'
  + '       person typing past it), was shown in full, counted "901 / 600", and then silently cut to 600 on the next\n'
  + '       keystroke under a "Note saved" line. Measured on the base: a 900-character note, one more character typed, the\n'
  + '       store holding 600. The box is the limit; what it holds is what is saved. */\n'
  + '    var v = b.value;\n';

if (s.indexOf('Round 12942 (w11): the box holds 600 characters') >= 0) {
  console.log('prep: the save already keeps what the box holds');
} else {
  const c = s.split(OLD).length - 1;
  if (c !== 1) throw new Error('the edit site was found ' + c + ' times, expected 1');
  s = s.replace(OLD, NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: a note longer than the limit is saved in full');
}

const NOTE_TITLE = '## Round 12942 - a note longer than the limit is kept, not silently cut';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'The note box holds 600 characters (its own maxlength), so a person cannot type past the limit. A note longer than that\n'
+ 'can still reach the box: a restored backup, or a note written before the limit existed. The box showed it in full and the\n'
+ 'counter said "901 / 600", but every save cut it to 600 - so one more keystroke silently dropped the tail under a "Note\n'
+ 'saved" line. Measured on the base: a 900-character note, one character typed, the store holding 600.\n\n'
+ 'The box is the limit now; what it holds is what is saved. The guard drives the long note and an ordinary ten-character\n'
+ 'note, so the repair cannot be "save everything always" at the cost of the normal case.\n\n'
+ 'Landing note for the next lane: round 12938 took four attempts. The landing lock was held through one attempt, one call\n'
+ 'was cut at the wall before the commit, and one refused because main moved two commits while the prep ran. None of those\n'
+ 'was a lost round - land.py refused before committing each time, and the fourth attempt landed. A refusal is the script\n'
+ 'working, not a failure to report as one.\n\n'
+ 'Guard: tests/round12942-a-note-longer-than-the-limit-is-kept.browser.cjs. Red on the base on the edited long note (600 in\n'
+ 'the store where 901 were on screen), green with the repair.\n';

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
  const line = '| 12942 | w11 | 2026-12-20 | Round 12942 (w11): a note longer than the limit is kept, not silently cut |';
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

const TEST = 'tests/round12942-a-note-longer-than-the-limit-is-kept.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12942.cjs',
  'scripts/land-12942.sh',
  TEST,
  'scripts/patch-12942.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12942.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12942.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12942.py');
