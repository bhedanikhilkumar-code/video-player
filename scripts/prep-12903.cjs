// Round 12903 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The decision: a load is a start. loadVideo builds a new player, so the play counter's mark from the previous session must
// not survive it - until this round it did, and a fresh load of the same video counted nothing.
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

const OLD1 = '  // Round 7539 fix: the play counter, in one place so a start after the video ended counts and a\n'
  + '  // resume after a pause does not. Returns true when this call counted a play.\n'
  + '  function vpCountPlay7539(id, isPlaying) {';
const NEW1 = '  // Round 7539 fix: the play counter, in one place so a start after the video ended counts and a\n'
  + '  // resume after a pause does not. Returns true when this call counted a play.\n'
  + '  /* Round 12903 (w11): what a start is, decided here rather than left to the next reader. A load is a start:\n'
  + '     loadVideo throws the old player away and builds a new one with a fresh src, so loading the same video again is\n'
  + '     the person starting it again and it counts. A resume inside one player is not: same session, same id, no count.\n'
  + '     The ended state is not a load either, so it clears the mark itself. Until this round the mark survived a load,\n'
  + '     so loading A, playing it, loading A again and playing it again left the store at one play while the person had\n'
  + '     started it twice - this comment said a start counts, and that was the one start it missed. */\n'
  + '  function vpCountPlay7539(id, isPlaying) {';
const OLD2 = '    if (iframe) { iframe.remove(); iframe = null; }\n'
  + '    iframe = document.createElement("iframe");\n';
const NEW2 = '    if (iframe) { iframe.remove(); iframe = null; }\n'
  + '    lastPlayId = null; // round 12903: a new player is a new start, so the next play counts even for the same video\n'
  + '    iframe = document.createElement("iframe");\n';

if (s.indexOf('round 12903: a new player is a new start') >= 0) {
  console.log('prep: a fresh load already clears the play mark');
} else {
  for (const [o, n, label] of [[OLD1, NEW1, 'rule'], [OLD2, NEW2, 'load']]) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('edit site ' + label + ' was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: a new player clears the play mark, so a fresh load of the same video counts');
}

const NOTE_TITLE = '## Round 12903 - a fresh load of the same video counts as a start';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'The play counter (round 7539) counts one play per start and not one per resume, and it tells them apart by remembering\n'
+ 'the id it counted last. A pause and resume inside one player is the same id, so it does not count, and the player\'s ended\n'
+ 'state clears the mark so a replay counts. A load was neither: loadVideo removes the old iframe and sets a fresh src, so\n'
+ 'loading the same video again is a new player and a new start - and the mark survived it. Measured on the base: load A,\n'
+ 'play it, load A again, play it again, and vp-stats.v1 stays at A plays 1 while the person has started A twice.\n\n'
+ 'The decision, written into the counter\'s own comment so the next person does not have to re-derive it: a load is a\n'
+ 'start. A resume inside one player is not. The ended state is not a load either, and keeps its own clear. The repair is\n'
+ 'one line where the player is built - lastPlayId = null - so every path that builds a player (a typed link, a row, a\n'
+ 'queue advance, an autoplay) starts a countable play, and no path that only resumes does.\n\n'
+ 'Guard: tests/round12903-a-fresh-load-of-the-same-video-counts-as-a-start.browser.cjs. Three steps: the first load of A\n'
+ 'counts 1, a fresh load of A counts 2, and a pause plus resume inside one load of B stays at 1. Red on the base on the\n'
+ 'middle step (1 against 2), green with the repair.\n';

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
  const line = '| 12903 | w11 | 2026-12-20 | Round 12903 (w11): a fresh load of the same video counts as a start |';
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

const TEST = 'tests/round12903-a-fresh-load-of-the-same-video-counts-as-a-start.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12903.cjs',
  'scripts/land-12903.sh',
  TEST,
  'scripts/patch-12903.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12903.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12903.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12903.py');
