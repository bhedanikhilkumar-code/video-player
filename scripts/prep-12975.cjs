// Round 12975 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: with an exact match for the video and a language-suffixed file both in the batch, the card counted both
// ("Subtitle files in this session: 2") and offered only the exact one, although its own hint says language-suffixed
// versions are offered, not guessed.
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

const html = fs.readFileSync(cwd + '/index.html', 'utf8');
const old1 = (html.match(/app-1\.[0-9a-f]{10}\.js/) || [])[0];
if (!old1) throw new Error('index.html names no app-1 bundle');
const file1 = cwd + '/' + old1;
let s1 = fs.readFileSync(file1, 'utf8');

const OLD = "matches=exact.length?exact:files.filter(function(f){return stem(f.name).indexOf(key+'.')===0;});if(exact.length===1){apply(exact[0]);return;}";
const NEW = "matches=exact.length?exact:files.filter(function(f){return stem(f.name).indexOf(key+'.')===0;});"
  + "if(exact.length===1){"
  + "/* Round 12975 (w11): an exact match loads itself, and the language-suffixed files for the same video were left out of the "
  + "offer entirely - the count said \"Subtitle files in this session: 2\" while the row offered one, although this card's own "
  + "hint says language-suffixed versions are offered, not guessed. They are offered beside the one that loaded, so the count "
  + "and the offer describe the same set. */"
  + "matches=files.filter(function(f){return f!==exact[0]&&stem(f.name).indexOf(key+'.')===0;});"
  + "apply(exact[0]);return;}";

if (s1.indexOf('Round 12975 (w11)') >= 0) {
  console.log('prep: the card already offers the suffixed files beside the exact match');
} else {
  const c = s1.split(OLD).length - 1;
  if (c !== 1) throw new Error('the match site was found ' + c + ' times, expected 1');
  s1 = s1.replace(OLD, NEW);
  fs.writeFileSync(file1, s1);
  execSync('node --check ' + JSON.stringify(file1), { stdio: 'inherit' });
  console.log('prep: the card offers the language-suffixed file it counts');
}

const NOTE_TITLE = '## Round 12975 - the folder card offers the language-suffixed file it counts';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Measured on the base with film.mp4 open and both film.srt and film.en.srt picked: "Subtitle files in this session: 2",\n'
+ 'status "Matched subtitle film.srt", and one chip - film.srt, the file that had just loaded by itself. The second file was\n'
+ 'counted and never offered, so the count and the offer described different sets, and the card\'s own hint ("Language-suffixed\n'
+ 'versions are offered, not guessed") was false for exactly the case it names.\n\n'
+ 'The exact match still loads itself; the suffixed files for the same video are now offered beside it as chips, so the two\n'
+ 'statements about the batch agree. A video with no exact match is unchanged: the suffixed files are the offer.\n\n'
+ 'Guard: tests/round12975-the-folder-card-offers-the-file-it-counts.browser.cjs.\n';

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
  const line = '| 12975 | w11 | 2026-12-20 | Round 12975 (w11): the folder card offers the language-suffixed file it counts |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
}

let newBundle = old1;
{
  const body = fs.readFileSync(file1, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === old1) console.log('unchanged: ' + old1 + ' already carries the hash of its content');
  else {
    fs.writeFileSync(cwd + '/' + want, body);
    fs.unlinkSync(file1);
    const html2 = fs.readFileSync(cwd + '/index.html', 'utf8');
    fs.writeFileSync(cwd + '/index.html', html2.replace('"' + old1 + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      if (parts[0] === old1) return want + ' ' + want.split('.')[1];
      return line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    console.log('renamed ' + old1 + ' -> ' + want + ' and relinked index.html');
    newBundle = want;
  }
  for (const f of fs.readdirSync(cwd)) {
    if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
    let tracked = false;
    try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
    if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
    fs.unlinkSync(f); console.log('prep: removed stray ' + f);
  }
}

const TEST = 'tests/round12975-the-folder-card-offers-the-file-it-counts.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12975.cjs',
  'scripts/land-12975.sh',
  TEST,
  'scripts/patch-12975.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12975.py'; }).concat([old1]);
execSync('python3 scripts/mkpatch.py scripts/patch-12975.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old1);
console.log('patch scripts/patch-12975.py');
