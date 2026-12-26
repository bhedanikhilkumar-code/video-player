// Round 12762 (queue lane): re-apply the whole round onto whatever main is now, relink, regenerate the patch module
// against the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Idempotent.
//
// The defect: the up-next strip named a renamed video by the title it used to have. Renaming writes
// prefs.customNames480 and every list row, the info card and the history lines print customName480(id) || title || id -
// but the strip's visible text printed item.title, so a video renamed "My Own Name" read "My Own Name" in its queue row
// and "Video B" on the strip above it, and the chip's visible text was not the name its own aria-label gave a screen
// reader. Measured on the tip, queue of three, middle one renamed: row "My Own Name", strip text "Video B", strip
// aria-label "Video B - My Own Name". The repair is one name used twice.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

// Cost, not output. A landing call runs this script inside its own budget, and on a blobless clone (--filter=blob:none)
// every `git show HEAD:app-1...js` is a network fetch of eleven megabytes. So: the fetch always runs (it is small and it
// is how a moved main is seen), the reset runs only when the tree is not already this round at the tip, and the old
// bundle's name and hash are read off the working tree when it is still there, with a small cache in .git for the runs
// where it is not. What the script prints, and every byte it produces, is unchanged.
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const MARK = 'var nm12762 = customName480(item.id)';
const appliedNow = () => {
  const named = bundleName();
  if (!named) return false;
  try { return fs.readFileSync(cwd + '/' + named, 'utf8').indexOf(MARK) >= 0; } catch (e) { return false; }
};
quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
const tip = run('git rev-parse origin/main');
const atTip = run('git rev-parse HEAD') === tip;
const applied = appliedNow();
if (atTip && applied) {
  console.log('prep: the tree is already this round at the tip, so nothing is fetched over and nothing is reset');
} else {
  quiet('git reset --hard ' + tip);
}
const base = run('git rev-parse HEAD');

const cachePath = cwd + '/.git/vp-round-12762.txt';
let oldBundle = null, oldSha = null;
{
  const named = bundleName();
  // The base's bundle is the one index.html names, when the round has not been applied yet: read it off the tree.
  if (named && !applied) {
    oldBundle = named;
    oldSha = crypto.createHash('sha256').update(fs.readFileSync(cwd + '/' + named)).digest('hex');
  } else {
    try {
      const cached = fs.readFileSync(cachePath, 'utf8').trim().split(' ');
      if (cached.length === 2 && /^app-1\.[0-9a-f]+\.js$/.test(cached[0])) { oldBundle = cached[0]; oldSha = cached[1]; }
    } catch (e) {}
    if (!oldBundle) {
      oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
      if (!oldBundle) throw new Error('the base index.html names no bundle');
      oldSha = crypto.createHash('sha256').update(execSync('git cat-file blob HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');
    }
  }
  try { fs.writeFileSync(cachePath, oldBundle + ' ' + oldSha + '\n'); } catch (e) {}
}

const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const STRIP_OLD =
'        var tt = document.createElement("span"); tt.className = "uq3-t"; tt.dir = "auto"; tt.textContent = item.title || (T("Video ") + item.id);\n';
const STRIP_NEW =
'        // Round 12762 (queue lane): the strip names a video the way its queue row does. Renaming writes prefs.customNames480\n' +
'        // and every row, the info card and the history lines print customName480(id) || title || id - but this line printed\n' +
'        // item.title, so a renamed video read "My Own Name" in its row and "Video B" on the strip above it, and the chip\n' +
'        // said one thing to the eye and another to a screen reader. Measured on the tip: row "My Own Name", strip text\n' +
'        // "Video B", strip aria-label "Video B - My Own Name". One name, used for both.\n' +
'        var nm12762 = customName480(item.id) || item.title || (T("Video ") + item.id);\n' +
'        var tt = document.createElement("span"); tt.className = "uq3-t"; tt.dir = "auto"; tt.textContent = nm12762;\n';
const LABEL_OLD =
'        b.setAttribute("aria-label", (customName480(item.id) || item.title || (T("Video ") + item.id)));\n';
const LABEL_NEW =
'        b.setAttribute("aria-label", nm12762);\n';

if (s.indexOf('var nm12762 = customName480(item.id)') >= 0) {
  console.log('prep: the strip already names a renamed video by its own name');
} else {
  if (s.split(STRIP_OLD).length - 1 !== 1) throw new Error('the strip\'s title line was not found exactly once');
  if (s.split(LABEL_OLD).length - 1 !== 1) throw new Error('the strip chip\'s aria-label was not found exactly once');
  s = s.replace(STRIP_OLD, STRIP_NEW).replace(LABEL_OLD, LABEL_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the strip names a renamed video by the name its row uses');
}

// The lane's own section. Appended to the queue lane's note when this round lands after the grip round, written as the
// file when it lands first - the two rounds share one note file and this script must work either way.
const NOTE =   "## The strip named a renamed video by its old title (round 12762)\n" +
  "\n" +
  "Renaming a video is a normal thing to do here: the info card's Rename chip writes `prefs.customNames480`, and every list\n" +
  "row, the info card and the history lines print `customName480(id) || title || id`. The up-next strip's visible text did\n" +
  "not - it printed `item.title` - while its own aria-label did. So a video renamed \"My Own Name\" read \"My Own Name\" in its\n" +
  "queue row and \"Video B\" on the strip one line above it.\n" +
  "\n" +
  "Measured on the tip, queue of three, the middle one renamed: queue row \"My Own Name\", strip text \"Video B\", strip\n" +
  "aria-label \"Video B - My Own Name\". The chip therefore said one thing to the eye and another to a screen reader, and the\n" +
  "two surfaces that describe the same video disagreed about its name.\n" +
  "\n" +
  "The repair is one name used twice: `customName480(id) || title || \"Video id\"`, computed once and used for the visible\n" +
  "text and for the chip's name. The guard is\n" +
  "`tests/round12762-the-strip-names-a-renamed-video-by-its-own-name.browser.cjs`, red on the base on \"the strip names the\n" +
  "renamed video by its own name, not by its old title (got \\\"Video B\\\")\", green with the repair, and it also holds a video\n" +
  "nobody renamed at \"Video C\" in both places so the change cannot spread to the ordinary case.\n" +
  "\n" +
  "Two traps. First, the state is seeded the way the Rename chip leaves it, in `vp-prefs.v1`'s `customNames480`, keyed by the\n" +
  "eleven-character id - a shorter key is dropped by the loader and the guard then measures an unrenamed video. Second, the\n" +
  "aria-label was already right, so a guard that read only the accessible name would have passed on the base; the defect is\n" +
  "in the text, and a guard here has to read the text the eye sees as well as the name the browser computes.\n";
{
  const notePath = cwd + '/docs/lane-notes/queue.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf('(round 12762)') >= 0) console.log('prep: docs/lane-notes/queue.md already carries this section');
  else { fs.writeFileSync(notePath, have ? have.replace(/\s*$/, '\n\n') + NOTE : NOTE); console.log('prep: wrote this section into docs/lane-notes/queue.md'); }
}

// The lane-note index: the queue row's section count, and the total, which is the sum of the rows. Both are read, not
// typed, because the grip round may or may not have landed first and other lanes move the total too.
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const noteText = fs.readFileSync(cwd + '/docs/lane-notes/queue.md', 'utf8');
  const count = (noteText.match(/^## /gm) || []).length;
  const rowRe = /\| \[queue\.md\]\(lane-notes\/queue\.md\) \| \d+ \|/;
  const totalRe = /^(\d+) sections in all/m;
  if (!totalRe.test(t)) throw new Error('the lane-notes section total was not found');
  if (rowRe.test(t)) {
    const before = t.match(rowRe)[0];
    const after = '| [queue.md](lane-notes/queue.md) | ' + count + ' |';
    if (before !== after) {
      t = t.replace(rowRe, after);
      t = t.replace(totalRe, (m, n) => String(Number(n) + (count - Number(before.match(/\| (\d+) \|/)[1]))) + ' sections in all');
    }
  } else {
    const anchor = '| [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 3 |';
    if (t.split(anchor).length - 1 !== 1) throw new Error('the lane-notes index row to insert before was not found exactly once');
    t = t.replace(anchor, '| [queue.md](lane-notes/queue.md) | ' + count + ' | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, the strip that said nothing followed while the countdown bar named the next row, and what this lane ruled out. |\n' + anchor);
    t = t.replace(totalRe, (m, n) => String(Number(n) + 1) + ' sections in all');
  }
  fs.writeFileSync(idx, t);
  console.log('prep: the lane-notes index says the queue note holds ' + count + ' section(s)');
}

// Relink: rename to the content hash, point index.html at the new name, record it in scripts/bundles.manifest.
let newBundle = currentBundle;
{
  const body = fs.readFileSync(file, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === currentBundle) {
    console.log('unchanged: ' + currentBundle + ' already carries the hash of its content');
  } else {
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
  'docs/lane-notes/queue.md',
  'scripts/prep-12762.cjs',
  'scripts/land-12762.sh',
  'tests/round12762-the-strip-names-a-renamed-video-by-its-own-name.browser.cjs',
  'scripts/patch-12762.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12762.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12762.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12762.py');
