// Round 12900 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the ▶ pill on a list row is drawn with the row, and the play counter repainted only the stats card, so a row
// already on screen kept the count it was drawn with - "▶ 2" beside a card reading "3 plays", until the next load rebuilt
// the list. The pill is filled in place now, the way paintChans468 fills a row's channel line learned later.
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

const OLD_HEAD = '  // Round 7539 fix: the play counter, in one place so a start after the video ended counts and a\n'
  + '  // resume after a pause does not. Returns true when this call counted a play.\n'
  + '  function vpCountPlay7539(id, isPlaying) {';
const NEW_HEAD = '  /* Round 12900 (w11): the \u25B6 pill on a list row is drawn with the row, and the play counter repainted only the\n'
  + '     stats card - so a row already on screen kept the count it was drawn with. Measured on the base: three plays of one\n'
  + '     video left vp-stats.v1 at plays 3 and the card reading "3 plays", while the video\'s history row still read "\u25B6 2"\n'
  + '     until the next load rebuilt the list. The pill is filled in place now, the way paintChans468 fills a row\'s channel\n'
  + '     line when the channel is learned later, and it is the row builder\'s own rule (only counts of 2+ show) applied again\n'
  + '     so a count that drops back under two takes the pill away. */\n'
  + '  function paintPlayBadges12900(id) {\n'
  + '    if (!id || typeof stats !== "object" || !stats || !stats.videos) return;\n'
  + '    var rec = stats.videos[id], n = (rec && typeof rec.plays === "number") ? rec.plays : 0;\n'
  + '    Array.prototype.forEach.call(document.querySelectorAll(\'.lib-item[data-vid="\' + id + \'"]\'), function (li) {\n'
  + '      var open = li.querySelector(".lib-open");\n'
  + '      if (!open) return;\n'
  + '      var b = open.querySelector(".play-badge");\n'
  + '      if (n > 1) {\n'
  + '        if (!b) { b = document.createElement("i"); b.className = "note-badge play-badge"; open.appendChild(b); }\n'
  + '        b.textContent = "\u25B6 " + n;\n'
  + '        b.title = T("Played {n} times").replace("{n}", n);\n'
  + '        b.setAttribute("aria-label", T("Played {n} times").replace("{n}", n));\n'
  + '      } else if (b && b.parentNode) { b.parentNode.removeChild(b); }\n'
  + '    });\n'
  + '  }\n'
  + '  window.__vpPaintPlayBadges12900 = paintPlayBadges12900;\n'
  + '  // Round 7539 fix: the play counter, in one place so a start after the video ended counts and a\n'
  + '  // resume after a pause does not. Returns true when this call counted a play.\n'
  + '  function vpCountPlay7539(id, isPlaying) {';
const OLD_CALL = '    stats.plays += 1; statsRec(id).plays += 1; statsPlayDay9936(id); saveStats(); renderStats();\n';
const NEW_CALL = '    stats.plays += 1; statsRec(id).plays += 1; statsPlayDay9936(id); saveStats(); renderStats();\n'
  + '    paintPlayBadges12900(id); // round 12900: the rows on screen follow the count too\n';

if (s.indexOf('function paintPlayBadges12900(') >= 0) {
  console.log('prep: the rows already follow the play count');
} else {
  for (const [o, n, label] of [[OLD_HEAD, NEW_HEAD, 'head'], [OLD_CALL, NEW_CALL, 'call']]) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('edit site ' + label + ' was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: a counted play repaints the \u25B6 pill on every row of that video');
}

const NOTE_TITLE = '## Round 12900 - the play pill on a list row follows the count the app holds';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Round 252 put a \u25B6 pill on every list row carrying the on-device play count when a video has been played more than\n'
+ 'once. The pill is drawn with the row. The play counter (round 7539) writes the store and repaints the stats card, and\n'
+ 'nothing repaints the rows, so a row already on screen keeps the number it was drawn with.\n\n'
+ 'Measured on the base with the fake player: six starts across two videos (A, B, A, A, B, A) leave vp-stats.v1 at A plays 3\n'
+ 'and B plays 2, the stats card beside the rows reading "3 plays" and "2 plays", and A\'s history row still reading "\u25B6 2".\n'
+ 'The next load, which rebuilds the list, draws "\u25B6 3". The number was never lost, only stale, which is why no single\n'
+ 'surface looked wrong on its own.\n\n'
+ 'The repair is the row builder\'s own rule applied again: paintPlayBadges12900(id) fills the pill in place from the store\n'
+ 'on every counted play, and removes it when a count is back under two. It is the idiom paintChans468 already uses for a\n'
+ 'row\'s channel line learned later.\n\n'
+ 'Not claimed: the play counter\'s own rule (round 7539) skips a start when the same video is loaded again with no other\n'
+ 'video in between, so A, A is one play - measured, a fourth consecutive load of A left plays at 2. Whether that is the\n'
+ 'intent is not settled here: the round that wrote the rule says a start after the video ended counts and a resume after a\n'
+ 'pause does not, and a fresh load of the same video is neither. That is its own round.\n\n'
+ 'Guard: tests/round12900-the-play-pill-on-a-row-follows-the-count.browser.cjs - six plays, then the store, the card and\n'
+ 'both rows read side by side. Red on the base on the row\'s number ("\u25B6 2" against a store of 3), green with the repair.\n';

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
  const line = '| 12900 | w11 | 2026-12-20 | Round 12900 (w11): the play pill on a list row follows the count |';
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

const TEST = 'tests/round12900-the-play-pill-on-a-row-follows-the-count.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12900.cjs',
  'scripts/land-12900.sh',
  TEST,
  'scripts/patch-12900.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12900.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12900.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12900.py');
