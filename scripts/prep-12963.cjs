// Round 12963 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the own-subtitle row's parser dropped a block whose timing line it could not read and counted nothing, so a
// five-line file with two such lines read "Subtitles loaded: bad.srt (3 lines)" with no word about the two that went.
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
const old5 = (html.match(/app-5\.[0-9a-f]{10}\.js/) || [])[0];
if (!old5) throw new Error('index.html names no app-5 bundle');
const file5 = cwd + '/' + old5;
let s5 = fs.readFileSync(file5, 'utf8');

const OLD = '        var a = tsec(lm[1]), z = tsec(lm[2]);\n        if (a == null || z == null) return;\n';
const NEW = '        var a = tsec(lm[1]), z = tsec(lm[2]);\n'
  + '        // Round 12963 (w11): a block whose arrow line carries a time this parser cannot read was dropped here with no\n'
  + '        // count at all - the block has a "-->", so the no-timing branch above stepped over it, and this line returned\n'
  + '        // without recording anything. Measured on the base: a five-line .srt with two such lines read "Subtitles\n'
  + '        // loaded: bad.srt (3 lines)" and the two lines were simply gone - not absorbed into a neighbour (the block is\n'
  + '        // dropped whole, text and all) and not named. The <track> row has named the same file since round 12950, and\n'
  + '        // the sentence, its plural form and both translations already exist here for the single-arrow case.\n'
  + '        if (a == null || z == null) { dropBadTime9683++; return; }\n';

if (s5.indexOf('Round 12963 (w11)') >= 0) {
  console.log('prep: the row already counts a timing it cannot read');
} else {
  const c = s5.split(OLD).length - 1;
  if (c !== 1) throw new Error('the parse site was found ' + c + ' times, expected 1');
  s5 = s5.replace(OLD, NEW);
  fs.writeFileSync(file5, s5);
  execSync('node --check ' + JSON.stringify(file5), { stdio: 'inherit' });
  console.log('prep: the own subtitle row counts a line whose timing cannot be read');
}

const NOTE_TITLE = '## Round 12963 - the own subtitle row counts a line whose timing cannot be read';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'The question the last report left open was whether the two lines were dropped or absorbed as caption text. They are\n'
+ 'dropped, and worse than silently: not counted at all. The parser splits the file into blocks; a block with no "-->" is\n'
+ 'counted (no timing, or a broken single arrow since 9683); a block whose arrow line carries a time `tsec` cannot read has a\n'
+ '"-->" so it is stepped over by that branch, and the line then returned without recording anything. The block is dropped\n'
+ 'whole, text included, so nothing was absorbed into a neighbouring cue either.\n\n'
+ 'Measured on the base: a five-line .srt with two such lines read "Subtitles loaded: bad.srt (3 lines)" - the three that\n'
+ 'survived - and said nothing about the two. Round 5901\'s rule does not cover this case: that rule is about a line with no\n'
+ 'arrow being caption text, and these lines have an arrow with an unreadable time, which is a lost caption.\n\n'
+ 'The count goes into the counter that already exists for the single-arrow case, so the sentence, its plural form and both\n'
+ 'translations are the ones the <track> row uses (round 12950) and this row already had since 9683. Nothing new is\n'
+ 'translated and the two rows now say the same thing about the same file.\n\n'
+ 'Guard: tests/round12963-the-own-subtitle-row-counts-a-timing-it-cannot-read.browser.cjs.\n';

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
  const line = '| 12963 | w11 | 2026-12-20 | Round 12963 (w11): the own subtitle row counts a line whose timing cannot be read |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
}

const renamed = {};
{
  const htmlNow = () => fs.readFileSync(cwd + '/index.html', 'utf8');
  const cur = (htmlNow().match(/app-5\.[0-9a-f]{10}\.js/) || [])[0];
  if (!cur) throw new Error('index.html lost its app-5 bundle');
  const body = fs.readFileSync(cwd + '/' + cur, 'utf8');
  const want = 'app-5.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  renamed.from = cur;
  if (want === cur) { console.log('unchanged: ' + cur + ' already carries the hash of its content'); renamed.to = cur; }
  else {
    fs.writeFileSync(cwd + '/' + want, body);
    fs.unlinkSync(cwd + '/' + cur);
    fs.writeFileSync(cwd + '/index.html', htmlNow().replace('"' + cur + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      if (parts[0] === cur) return want + ' ' + want.split('.')[1];
      return line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    console.log('renamed ' + cur + ' -> ' + want + ' and relinked index.html');
    renamed.to = want;
  }
  for (const f of fs.readdirSync(cwd)) {
    if (!/^app-5\.[0-9a-f]{10}\.js$/.test(f) || f === renamed.to) continue;
    let tracked = false;
    try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
    if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
    fs.unlinkSync(f); console.log('prep: removed stray ' + f);
  }
}

const TEST = 'tests/round12963-the-own-subtitle-row-counts-a-timing-it-cannot-read.browser.cjs';
const files = [
  'index.html',
  renamed.to,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12963.cjs',
  'scripts/land-12963.sh',
  TEST,
  'scripts/patch-12963.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12963.py'; }).concat([renamed.from]);
execSync('python3 scripts/mkpatch.py scripts/patch-12963.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + renamed.from);
console.log('patch scripts/patch-12963.py');
