// Round 12924 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: a chapter line whose time the list already held was dropped with no count, so pasting the same list twice
// answered "No new times found - write lines like 1:23 Chorus." - the twin of round 12831's past-the-end fix.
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

const EDITS = [
 ['      var added = 0, pastEnd = 0, full = 0;\n',
  '      var added = 0, pastEnd = 0, full = 0, dup12924 = 0;\n'],
 ['        if (arr.some(function (x) { return x.t === sec; })) return;\n',
  '        /* Round 12924 (w11): a line whose time the list already holds was dropped without a count, so pasting the same\n'
  + '           chapter list twice answered "No new times found - write lines like 1:23 Chorus." - the times were found and\n'
  + '           read, and the box asked for the lines the person had just written. It is the twin of round 12831, which fixed\n'
  + '           the same sentence for times past the end of the video; the repeat is counted and named like the other two. */\n'
  + '        if (arr.some(function (x) { return x.t === sec; })) { dup12924++; return; }\n'],
 ['      var droppedM = pastEnd + full;\n',
  '      var droppedM = pastEnd + full + dup12924;\n'],
 ['      if (full) msg.textContent += " " + full + " " + T("skipped: a video keeps up to 30 moments.");\n',
  '      if (full) msg.textContent += " " + full + " " + T("skipped: a video keeps up to 30 moments.");\n'
  + '      if (dup12924) msg.textContent += " " + dup12924 + " " + T("skipped: already in the list.");\n'],
 ['  Object.assign(TR_MSG, {"skipped: past the end of the video.": ',
  '  Object.assign(TR_MSG, {"skipped: already in the list.": ["\u091b\u094b\u0921\u093c\u0947 \u0917\u090f: \u092a\u0939\u0932\u0947 \u0938\u0947 \u0932\u093f\u0938\u094d\u091f \u092e\u0947\u0902 \u0939\u0948\u0902.", "\u0a9b\u0acb\u0aa1\u0acd\u0aaf\u0abe: \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0 \u0aaf\u0abe\u0aa6\u0ac0\u0aae\u0abe\u0a82 \u0a9b\u0ac7."]});\n'
  + '  Object.assign(TR_MSG, {"skipped: past the end of the video.": '],
];

if (s.indexOf('Round 12924 (w11): a line whose time the list already holds') >= 0) {
  console.log('prep: the paste already counts the times it had');
} else {
  for (const [o, n] of EDITS) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('an edit site was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the paste counts the times it already had and names them');
}

const NOTE_TITLE = '## Round 12924 - the chapters paste counts the times it already had';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'The "Add chapters from a typed list" box reports what it did in one line: how many moments it added, then how many it\n'
+ 'skipped and why - past the end of the video (12858) or the 30-moment cap. A line whose time the list already held was\n'
+ 'dropped with no count at all, so pasting the same chapter list twice answered "No new times found - write lines like\n'
+ '1:23 Chorus.": the times were found and read, and the box asked for the lines the person had just written. Round 12831\n'
+ 'fixed exactly this sentence for times past the end of the video; this is its twin, found by driving the box rather than\n'
+ 'reading it.\n\n'
+ 'Measured on the base: three lines add three moments; the same three again answer the format hint with the store still at\n'
+ 'three; one repeat and one new moment answer "Added 1 moment." with the repeat unmentioned; prose still gets the format\n'
+ 'hint, which is right because those lines really did not parse.\n\n'
+ 'The repeat is counted now and named in the app\'s own skip shape: "3 skipped: already in the list." with a new Hindi and\n'
+ 'Gujarati row written in the words the two existing skip rows use. The line for a paste that adds nothing but repeats is\n'
+ '"No new moments were added." plus that count, so the format hint is left to the lines that did not parse.\n\n'
+ 'Guard: tests/round12924-the-chapters-paste-counts-the-times-it-already-had.browser.cjs. Four readings in English - clean\n'
+ 'paste, the same paste again, one repeat with one new moment, and prose - plus the same repeat sentence rendered in Hindi,\n'
+ 'because that row is new copy. Red on the base on the second reading, green with the repair.\n';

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
  const line = '| 12924 | w11 | 2026-12-20 | Round 12924 (w11): the chapters paste counts the times it already had |';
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

const TEST = 'tests/round12924-the-chapters-paste-counts-the-times-it-already-had.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12924.cjs',
  'scripts/land-12924.sh',
  TEST,
  'scripts/patch-12924.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12924.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12924.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12924.py');
