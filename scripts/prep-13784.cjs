// Round 13784 (playlists lane): a playlist's video cap is one number, and every sentence that names it reads that number.
//
// The cap of 50 was typed as a literal in six comparisons and in eight sentences (two "is full (50 videos).", four "A
// playlist holds up to 50 videos - the other", two "/50" readouts). Moving the cap meant finding all fourteen by hand, and
// a sentence left behind would tell a person the wrong number while the code refused at the right one. One declaration
// now, and every comparison and every sentence reads it. Idempotent, so land.py can re-apply it inside the lock.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/plcap';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

// The round's own files live outside the tree; the prep puts them where the commit carries them.
{
  fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13784.cjs'));
  fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
    path.join(root, 'tests', 'round13784-a-playlists-video-cap-is-one-number-and-every-sentence-reads-it.test.cjs'));
}

// The bundle the BASE carries, read from the commit, not from the tree: land.py runs this prep again inside the lock,
// where the tree already carries this round's bundle, and a "before" taken from the tree then names the new bundle - so
// the module stops declaring the removal of the one the commit actually deletes, and the gate audits 80,000 removed
// lines one grep at a time ("unauthored removal in app-1.<old>.js").
const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();          // the file the tree carries now: what this run edits
const before = baseBundle || treeBundle;  // what the commit deletes and the module must declare
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

const READS = [
  ['pl.items.length >= 50', 'pl.items.length >= PL_VID_CAP', 4],
  ['tgt.items.length >= 50', 'tgt.items.length >= PL_VID_CAP', 1],
  ['pick.items.length < 50', 'pick.items.length < PL_VID_CAP', 1],
  ['T("is full (50 videos).")', 'T("is full (" + PL_VID_CAP + " videos).")', 2],
  ['T("A playlist holds up to 50 videos - the other ")', 'T("A playlist holds up to " + PL_VID_CAP + " videos - the other ")', 4],
  ['+ "/50"', '+ "/" + PL_VID_CAP', 2]
];

if (s.indexOf('var PL_VID_CAP =') >= 0) {
  console.log('prep: the cap is already one number in this tree');
} else {
  const anchor = 'var QUEUE_CAP = 50;';
  if (s.indexOf(anchor) < 0) throw new Error('the queue cap declaration was not found to put the playlist cap beside');
  s = s.replace(anchor, anchor + '\nvar PL_VID_CAP = 50;   // one number for a playlist\'s videos: six comparisons and eight sentences read it (round 13784)');
  READS.forEach(function (r) {
    const hits = s.split(r[0]).length - 1;
    if (hits !== r[2]) throw new Error('expected ' + r[2] + ' of ' + JSON.stringify(r[0]) + ', found ' + hits);
    s = s.split(r[0]).join(r[1]);
  });
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: the playlist cap is one number, and six comparisons and eight sentences read it');
}

// The pin lists the five add paths by their exact source text, so it moves with them and gains the constant's own check.
{
  const pinPath = path.join(root, 'tests', 'pin-every-playlist-add-path-honours-the-fifty-cap.test.cjs');
  let p = fs.readFileSync(pinPath, 'utf8');
  if (p.indexOf('PL_VID_CAP') < 0) {
    READS.forEach(function (r) { p = p.split(r[0]).join(r[1]); });
    p = p.replace("console.log('PASS all ' + guards.length + ' playlist add paths still honour the 50-item cap');",
      "assert.equal((src.match(/var PL_VID_CAP = \\d+;/g) || []).length, 1, 'the cap the five paths compare against is declared once');\n" +
      "console.log('PASS all ' + guards.length + ' playlist add paths still honour the cap, and read the one number that sets it');");
    fs.writeFileSync(pinPath, p);
    execFileSync('node', ['--check', pinPath], { cwd: root, stdio: 'inherit' });
    console.log('prep: the add-path pin moved to the constant and checks it is declared once');
  } else console.log('prep: the add-path pin already reads the constant');
}

// The bundle's name is the hash of its content.
const want = 'app-1.' + crypto.createHash('sha1').update(fs.readFileSync(file, 'utf8')).digest('hex').slice(0, 10) + '.js';
if (want === treeBundle) {
  console.log('prep: the bundle name did not move, so this is a re-apply');
} else {
  fs.writeFileSync(path.join(root, want), fs.readFileSync(file, 'utf8'));
  fs.unlinkSync(file);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  if (html.indexOf('"' + treeBundle + '"') < 0) throw new Error('index.html does not point at ' + treeBundle);
  fs.writeFileSync(path.join(root, 'index.html'), html.replace('"' + treeBundle + '"', '"' + want + '"'));
  const manPath = path.join(root, 'scripts', 'bundles.manifest');
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    if (parts[0] === treeBundle) return want + ' ' + want.split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
  if (named() !== want) throw new Error('index.html names ' + named() + ' but the rename produced ' + want);
  console.log('prep: renamed ' + treeBundle + ' -> ' + want + ' and repointed index.html and the manifest');
}

// The lane note and its index row and total.
const NOTE_TITLE = '## Round 13784 - a playlist\'s video cap is one number, and every sentence reads it';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'A playlist holds 50 videos, and the number was typed by hand in six comparisons and in eight sentences: two "is full (50\n' +
'videos).", four "A playlist holds up to 50 videos - the other", and two "/50" readouts on the card and in the popup. Moving\n' +
'the cap meant finding all fourteen, and a sentence left behind would tell a person the wrong number while the code refused at\n' +
'the right one - the same defect w3 found in the queue and Watch later caps, in the list that had not been converted.\n\n' +
'The change is one declaration, `var PL_VID_CAP = 50;` beside the queue and Watch later caps, and every comparison and every\n' +
'sentence reading it. The sentences are composed as the queue\'s already are - `T("is full (" + PL_VID_CAP + " videos).")` -\n' +
'so the Hindi and Gujarati rows that carry 50 stay exactly as they are, and a moved cap falls back to English with the new\n' +
'number rather than claiming the old one in three languages.\n\n' +
'Reading, before and after: a playlist at the cap refuses with the same sentence, but the number in it now comes from the\n' +
'declaration. Change `PL_VID_CAP` to 60 and the refusals, the readouts and the "holds up to" line all say 60 with no other\n' +
'edit; leave a sentence on 50 and `tests/round13784-a-playlists-video-cap-is-one-number-and-every-sentence-reads-it.test.cjs`\n' +
'goes red on it by name.\n\n' +
'The pin that lists the five add paths moves with them and now also asserts the cap is declared once. Not converted, and\n' +
'named here so the next round can take it: the truncating `.slice(0, 50)` paths, which cut a list to the cap rather than\n' +
'compare against it, still carry the literal.\n\n' +
'Guard: `tests/round13784-a-playlists-video-cap-is-one-number-and-every-sentence-reads-it.test.cjs` and the updated\n' +
'`tests/pin-every-playlist-add-path-honours-the-fifty-cap.test.cjs`. Red on the base (no declaration, fourteen literals),\n' +
'green with the repair.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/playlists.md');
  }
  // The row and the total are recomputed from the files, not incremented: a prep that runs twice (once by the lane and
  // once inside the lock) must not raise the row twice, which is how 13784's first attempt refused with "carries 101
  // section(s) and the index says 102".
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[playlists\.md\]\(lane-notes\/playlists\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the playlists row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) {
    t = t.replace(m[0], '| [playlists.md](lane-notes/playlists.md) | ' + sections + ' |');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for playlists.md now says ' + sections);
  }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) {
    t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections');
    fs.writeFileSync(idx, t2);
    console.log('prep: the index total now says ' + sum + ', the sum of its rows');
  }
}

// This round's own version: one minor step above the base, stepped past any published tag.
{
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
  if (!m) throw new Error('package.json version is not x.y.z: ' + pkg.version);
  // Exactly one step above the BASE, which is the rule the landing checks. Stepping past published tags here is wrong:
  // it puts the tree two or three steps above its base, and the landing refuses that ("says 63.3.0 and its base carries
  // 63.0.0"). A tag already published at that step is the landing's refusal and the retry's job, on a newer base.
  const step = (v) => { const p = v.split('.').map(Number); return p[1] + 1 > 9 ? (p[0] + 1) + '.0.0' : p[0] + '.' + (p[1] + 1) + '.0'; };
  const basePkg = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' }));
  const bumped = step(pkg.version);
  // Idempotent: land.py runs this prep again before the first attempt, and a second bump would put the tree two steps
  // above its base ("says 63.4.0 and its base carries 63.2.0"). A tree already one step above its base is already done.
  const already = pkg.version !== basePkg.version && pkg.version === step(basePkg.version);
  if (!already && bumped !== pkg.version) {
    fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace('"version": "' + pkg.version + '"', '"version": "' + bumped + '"'));
    console.log('prep: package.json version ' + pkg.version + ' -> ' + bumped);
  }
}

const newBundle = named();
const files = ['index.html', newBundle, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13784.cjs',
  'tests/pin-every-playlist-add-path-honours-the-fifty-cap.test.cjs',
  'tests/round13784-a-playlists-video-cap-is-one-number-and-every-sentence-reads-it.test.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', newBundle, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13784.cjs',
  'tests/pin-every-playlist-add-path-honours-the-fifty-cap.test.cjs',
  'tests/round13784-a-playlists-video-cap-is-one-number-and-every-sentence-reads-it.test.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13784.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13784.py');
