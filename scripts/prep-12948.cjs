// Round 12948 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: a Saved lyrics row called playAt(id, 0), which is not in its scope - tapping a row threw "playAt is not
// defined" and nothing played.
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

const OLD = '          playAt(id, 0);\n';
const NEW = '          /* Round 12948 (w11): the row called playAt, which is not in this scope - tapping a saved-lyrics row threw\n'
  + '             "playAt is not defined", the link box stayed empty and nothing played, under an aria-label promising it\n'
  + '             would. It uses the play path every other card uses: the link box and loadVideo. */\n'
  + '          linkInput.value = "https://youtu.be/" + id; loadVideo(0, null, -1, true);\n';

if (s.indexOf('Round 12948 (w11): the row called playAt') >= 0) {
  console.log('prep: the row already uses the shared play path');
} else {
  const c = s.split(OLD).length - 1;
  if (c !== 1) throw new Error('the edit site was found ' + c + ' times, expected 1');
  s = s.replace(OLD, NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: a saved lyrics row plays the video it names');
}

const NOTE_TITLE = '## Round 12948 - the saved lyrics row plays the video it names';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Driving the Lyrics card and the Saved lyrics card under it turned this up: each row says "Tap one to play it with its\n'
+ 'lyrics" in its accessible name, and its handler called playAt(id, 0) - a function that is not in that closure. Measured on\n'
+ 'the base: tapping a row threw "playAt is not defined" in the page, the link box stayed empty, no player was built, and the\n'
+ 'row did turn Show on video on before failing, so the only visible effect was a promise it did not keep.\n\n'
+ 'The row uses the play path the rest of the app uses now - the link box and loadVideo - which is what the moments library,\n'
+ 'the global finder and the note-at-a-time card all call. The guard taps the row and checks three things: the link box holds\n'
+ 'that video, Show on video is on, and a player exists. Red on the base on the first of those, and the run also failed on the\n'
+ 'page error the row threw.\n\n'
+ 'The rest of the Lyrics card was clean: Clear lyrics emptied box and store, disabled Copy, Clear and Save as .lrc, offered\n'
+ 'Undo, and Undo restored the words to both; Copy put the words on the clipboard; Save as .lrc downloaded a real file with\n'
+ 'the [ti:] header and the three lines in it; Show on video flipped its pressed state and the label with it. There is no LRC\n'
+ 'import in this card - the import lives in the subtitle card - so the earlier plan to drive one here was wrong and this\n'
+ 'round says so.\n\n'
+ 'Guard: tests/round12948-the-saved-lyrics-row-plays-the-video-it-names.browser.cjs.\n';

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
  const line = '| 12948 | w11 | 2026-12-20 | Round 12948 (w11): the saved lyrics row plays the video it names |';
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

const TEST = 'tests/round12948-the-saved-lyrics-row-plays-the-video-it-names.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12948.cjs',
  'scripts/land-12948.sh',
  TEST,
  'scripts/patch-12948.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12948.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12948.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12948.py');
