// Round 12915 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: at 30 moments the Save chip stayed live and answered "Moment list is full (30)." only after the press, so the
// rule was learned by failing at it. It is disabled at the cap now, with that same sentence as its reason.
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

const OLD1 = '    window.vpWhyCard(card, why, "moments", "#markClearBtn, #markShiftBackBtn, #markShiftFwdBtn, #markRandBtn, #markLinkBtn299");\n';
const NEW1 = OLD1
  + '    /* Round 12915 (w11): Save this moment is the one control in this row that has to stay live with no moments - it is\n'
  + '       the control the sentence above names - and at 30 moments it was the one that stayed live when it could not act,\n'
  + '       answering "Moment list is full (30)." only after the press. It is disabled at the cap now and carries that same\n'
  + '       sentence as its reason, so the rule is read before the press rather than learned by failing at it. The click\n'
  + '       guard stays, because a moment added in another tab can reach the cap between paints. */\n'
  + '    window.vpWhyCard(card, function () { return "Moment list is full (30)."; }, "moments", "#markAddBtn");\n';
const OLD2 = '    setMarkBtns(items.length);\n';
const NEW2 = '    setMarkBtns(items.length);\n'
  + '    var addFull12915 = $("markAddBtn"); if (addFull12915) addFull12915.disabled = items.length >= 30; // round 12915: full list, visibly\n';

if (s.indexOf('Round 12915 (w11): Save this moment') >= 0) {
  console.log('prep: the chip is already unavailable at the cap');
} else {
  for (const [o, n, label] of [[OLD1, NEW1, 'why'], [OLD2, NEW2, 'paint']]) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('edit site ' + label + ' was found ' + c + ' times, expected 1');
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: Save this moment is disabled at the 30-moment cap and says why');
}

const NOTE_TITLE = '## Round 12915 - Save this moment is visibly unavailable at the 30-moment cap';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'A video keeps 30 moments. At 30 the Save chip stayed live and answered "Moment list is full (30)." only after the press,\n'
+ 'so the rule was learned by failing at it instead of by reading it - an honest state, but not a legible one. Measured on\n'
+ 'the base: 30 moments seeded, video open, the chip enabled with no reason line, the sentence appearing only in the toast\n'
+ 'after a tap.\n\n'
+ 'The chip is disabled at the cap now and carries that same sentence as its reason through the card\'s own why mechanism, so\n'
+ 'the state is read before the press. The sentence is not new copy: the toast already used it and it already has its Hindi\n'
+ 'and Gujarati rows. Below the cap nothing changes - this is the one control in the row that has to stay live with no\n'
+ 'moments, because it is the control the row\'s own reason names, and the guard checks both halves. The click handler keeps\n'
+ 'its guard, because a moment added in another tab can reach the cap between paints.\n\n'
+ 'Guard: tests/round12915-save-this-moment-is-unavailable-at-the-cap.browser.cjs. At 30 moments the chip is disabled and\n'
+ 'its reason is "Moment list is full (30)."; with two moments it is live with no reason. Red on the base on the first step\n'
+ '(enabled where it should be unavailable), green with the repair.\n';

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
  const line = '| 12915 | w11 | 2026-12-20 | Round 12915 (w11): Save this moment is visibly unavailable at the 30-moment cap |';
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

const TEST = 'tests/round12915-save-this-moment-is-unavailable-at-the-cap.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12915.cjs',
  'scripts/land-12915.sh',
  TEST,
  'scripts/patch-12915.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12915.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12915.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12915.py');
