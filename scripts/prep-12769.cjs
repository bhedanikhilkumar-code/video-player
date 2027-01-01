// Round 12769 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Every edit is applied
// by pattern and is idempotent, so a second run on an already-prepared tree changes nothing.
//
// The defect: the playlist card's length line states a time left for the unwatched videos ("2 unwatched · ~ 10 min
// left") while counting only those whose length the app has learned. The total part of the same line qualifies itself
// with "2/3 lengths known", but that denominator covers the whole playlist including the watched video, so it does not
// say what the left figure counted. Measured on the tip: three videos, the first watched (1 hr), the second unwatched
// (10 min), the third unwatched with no learned length - "~ 1 hr 10 min · 2/3 lengths known · 2 unwatched · ~ 10 min
// left", a remaining time for two videos that has counted one.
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

const DECL_OLD = 'var plKnown = 0, plSecs = 0, plUnw326 = 0, plUnwSecs326 = 0, plWatched326 = 0;';
const DECL_NEW =
'// Round 12769 (playlists lane): the line\'s time-left figure counts only the unwatched videos whose length the app has\n' +
'      // learned, and it used to state the result as the time the rest of the playlist needs. It carries the same\n' +
'      // qualifier the total carries now, for the figure it actually qualifies: plUnwKnown326 of plUnw326.\n' +
'      var plKnown = 0, plSecs = 0, plUnw326 = 0, plUnwSecs326 = 0, plUnwKnown326 = 0, plWatched326 = 0;';
const LOOP_OLD = 'else { plUnw326++; if (d > 0) plUnwSecs326 += d; }';
const LOOP_NEW = 'else { plUnw326++; if (d > 0) { plUnwSecs326 += d; plUnwKnown326++; } }';
const TAIL_OLD = 'up326 + " " + T("min")) + " " + T("left") : "");';
const TAIL_NEW = 'up326 + " " + T("min")) + " " + T("left") : "") + (plUnwSecs326 > 0 && plUnwKnown326 < plUnw326 ? " · " + plUnwKnown326 + "/" + plUnw326 + " " + T("lengths known") : "");';

if (s.indexOf('plUnwKnown326') >= 0) {
  console.log('prep: the time-left figure already says how many lengths it counted');
} else {
  if (s.split(DECL_OLD).length - 1 !== 1) throw new Error('the length line\'s counters were not found exactly once');
  if (s.split(LOOP_OLD).length - 1 !== 1) throw new Error('the unwatched branch was not found exactly once');
  if (s.split(TAIL_OLD).length - 1 !== 1) throw new Error('the end of the time-left sentence was not found exactly once');
  s = s.replace(DECL_OLD, DECL_NEW).replace(LOOP_OLD, LOOP_NEW).replace(TAIL_OLD, TAIL_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the time-left figure counts the lengths it counted, and says so when it counted fewer');
}

const NOTE_TITLE = '## Round 12769 - the time left says how many lengths it counted';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The playlist card\'s length line ends with a figure about the unwatched videos: "2 unwatched · ~ 10 min left". That\n' +
'figure sums the unwatched videos whose length the app has learned and says nothing about the ones it has not, while the\n' +
'total at the front of the same line carries its own qualifier ("2/3 lengths known"). The qualifier is not a substitute:\n' +
'its denominator is the whole playlist, watched videos included, so a playlist whose missing length belongs to a watched\n' +
'video prints the qualifier while the left figure is complete, and one whose missing length belongs to an unwatched\n' +
'video prints the same qualifier while the left figure is short. The sentence promises a remaining time it cannot know.\n\n' +
'Measured on the tip, three videos - the first watched at 1 hr, the second unwatched at 10 min, the third unwatched with\n' +
'no learned length: "~ 1 hr 10 min · 2/3 lengths known · 2 unwatched · ~ 10 min left". The rest of that playlist is at\n' +
'least ten minutes and can be hours.\n\n' +
'The repair adds the count of what the figure counted, in the words the total already uses, so nothing new is owed in\n' +
'Hindi or Gujarati: "~ 1 hr 10 min · 2/3 lengths known · 2 unwatched · ~ 10 min left · 1/2 lengths known". When every\n' +
'unwatched length is known the qualifier is not printed at all, so a fully learned playlist reads exactly as before -\n' +
'that is why the older guard for the hours wording still passes unchanged.\n\n' +
'The guard is `tests/round12769-the-time-left-says-how-many-lengths-it-counted.browser.cjs`. Red on the base on "the time\n' +
'left counts only the unwatched videos whose length the app knows and says nothing about the ones it left out", green\n' +
'with the repair. It asserts the condition rather than a wording: if the line prints a time left, that part must carry\n' +
'a lengths-known count. Dropping the time and leaving the count would also pass it, which is the other honest repair.\n';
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
  'scripts/prep-12769.cjs',
  'scripts/land-12769.sh',
  'tests/round12769-the-time-left-says-how-many-lengths-it-counted.browser.cjs',
  'scripts/patch-12769.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12769.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12769.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12769.py');
