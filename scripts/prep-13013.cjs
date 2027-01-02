// Round 13013 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the transcript card stored a refused file's dropped-line count in the counter its notice line reads, so the
// line said "Nothing changed - <old file> is still open. Skipped N subtitle lines..." about two different files at once.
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

// 1. a refusal is not a load: the counter it does not own is left alone, and the flag stops the skip clause
const REFUSE_OLD = "skippedCount263=a.dropped||0;paint();return;}";
const REFUSE_NEW = "/* Round 13013 (w11): the count this branch wrote belongs to the file that was REFUSED, and the line it feeds sits\n"
  + "next to a notice that says the file already open is unchanged - so one sentence described two files. Measured on the\n"
  + "base: good lines loaded, then a prose file refused, read \"No readable subtitle lines found in prose.srt. Nothing\n"
  + "changed - skippy.srt is still open. Skipped 1 subtitle line whose timing or text could not be used.\" The 1 was\n"
  + "prose.srt's, read as if it belonged to the file that is open, which had skipped 2. The counter is the open file's and\n"
  + "stays its own; the skip clause is withheld while a refusal is on screen. */\n"
  + "refused263=true;paint();return;}";

const LOAD_OLD = "skippedCount263=a.dropped||0;notice=a.length>2000?";
const LOAD_NEW = "refused263=false;skippedCount263=a.dropped||0;notice=a.length>2000?";

const DECL_OLD = "var skipLine261=skippedCount263?";
const DECL_NEW = "var skipLine261=(!refused263&&skippedCount263)?";

const FLAG_ANCHOR = "    var loaded263=null,skippedCount263=0;\n";
const FLAG_NEW = "    var loaded263=null,skippedCount263=0;\n"
  + "    // Round 13013 (w11): true while the notice on screen is about a file that was refused, so the skip count - which\n"
  + "    // belongs to the file that is open - is not printed beside it.\n"
  + "    var refused263=false;\n";

function swap(s, what, OLD, NEW, want) {
  const c = s.split(OLD).length - 1;
  if (c !== want) throw new Error(what + ' was found ' + c + ' times, expected ' + want);
  return s.split(OLD).join(NEW);
}

if (s1.indexOf('refused263') >= 0) {
  console.log('prep: the card already keeps a refusal out of the skip count');
} else {
  s1 = swap(s1, 'the flag', FLAG_ANCHOR, FLAG_NEW, 1);
  s1 = swap(s1, 'the refusal path', REFUSE_OLD, REFUSE_NEW, 1);
  s1 = swap(s1, 'the load path', LOAD_OLD, LOAD_NEW, 1);
  s1 = swap(s1, 'the sentence', DECL_OLD, DECL_NEW, 1);
  fs.writeFileSync(file1, s1);
  execSync('node --check ' + JSON.stringify(file1), { stdio: 'inherit' });
  console.log('prep: the transcript card keeps a refused file\'s skip count out of its notice');
}

const NOTE_TITLE = '## Round 13013 - the transcript card keeps a refused file out of its skip count';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Driving the transcript workbench for the first time tonight. Loading good.srt then skippy.srt was right: the notice said\n'
+ '"Skipped 2 subtitle lines whose timing or text could not be used." - two, for the one broken timing and the one line with\n'
+ 'no text. Then a prose file was refused, and the line read "No readable subtitle lines found in prose.srt. Nothing changed\n'
+ '- skippy.srt is still open. Skipped 1 subtitle line whose timing or text could not be used." The 1 belonged to the refused\n'
+ 'file, printed beside a sentence saying the open file is unchanged, which had skipped 2.\n\n'
+ 'The refusal branch wrote the refused file\'s dropped count into the counter the notice line reads. A refusal is not a load:\n'
+ 'the counter now stays the open file\'s, and the skip clause is withheld while a refusal is on screen, so the line describes\n'
+ 'exactly one file.\n\n'
+ 'Guard: tests/round13013-the-transcript-card-keeps-a-refusal-out-of-its-skip-count.browser.cjs.\n';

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
  const line = '| 13013 | w11 | 2026-12-20 | Round 13013 (w11): the transcript card keeps a refused file out of its skip count |';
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

const TEST = 'tests/round13013-the-transcript-card-keeps-a-refusal-out-of-its-skip-count.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-13013.cjs',
  'scripts/land-13013.sh',
  TEST,
  'scripts/patch-13013.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13013.py'; }).concat([old1]);
execSync('python3 scripts/mkpatch.py scripts/patch-13013.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old1);
console.log('patch scripts/patch-13013.py');
