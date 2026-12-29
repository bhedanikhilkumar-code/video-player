// Round 12995 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the typed "Set the timing" path computed the whole sentence (apply() names the cues a shift pushed before the
// start and past the end) and then replaced it with a shorter one that names neither.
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

const file1 = cwd + '/index.html';
let s1 = fs.readFileSync(file1, 'utf8');

const OLD = '    if (t !== offset) { offset = t; apply(); subOffSave6006(offset); if (window.__vpSubOff314) window.__vpSubOff314("abs", t); }\n'
  + '    paintVal();\n'
  + '    say5533Set(function () { msg.textContent = T("Subtitles shifted by ") + fmtOff() + "."; });\n';
const NEW = '    if (t !== offset) { offset = t; apply(); subOffSave6006(offset); if (window.__vpSubOff314) window.__vpSubOff314("abs", t); }\n'
  + '    paintVal();\n'
  + '    // Round 12995 (w11): apply() above already builds the whole sentence - how far the timing moved, the cues a shift\n'
  + '    // pushed before the start, and the lines it pushed past the end of the video - and this line then replaced it with\n'
  + '    // a shorter one that named neither count. Measured on the base with a 10-second clip and three cues at 1-4 s: the\n'
  + '    // +5 s chips read "Subtitles shifted by +10.0 s. 3 lines now start after the video ends." while typing 10 and\n'
  + '    // pressing Set read "Subtitles shifted by +10.0 s." - the same state, the same missing captions, no word about\n'
  + '    // them. Typing a negative value lost "Cues removed before the start" the same way. The typed path says what the\n'
  + '    // chips say now, in the same words.\n'
  + '    say5533Set(function () { msg.textContent = T("Subtitles shifted by ") + fmtOff() + "." + (shiftedAway5531 ? " " + T("Cues removed before the start:") + " " + shiftedAway5531 : "") + pastEndNote5531(); });\n';

if (s1.indexOf('Round 12995 (w11)') >= 0) {
  console.log('prep: the typed path already names the counts');
} else {
  const c = s1.split(OLD).length - 1;
  if (c !== 1) throw new Error('the typed site was found ' + c + ' times, expected 1');
  s1 = s1.replace(OLD, NEW);
  fs.writeFileSync(file1, s1);
  console.log('prep: the typed timing box names the lines a shift pushed past the end');
}

const NOTE_TITLE = '## Round 12995 - the typed timing box names the lines a shift pushed past the end';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Measured on the base with a 10-second local clip and a three-cue file at 1-4 s. Chips to +10 s read "Subtitles shifted by\n'
+ '+10.0 s. 3 lines now start after the video ends." Typing 10 and pressing Set read "Subtitles shifted by +10.0 s." - the\n'
+ 'same state, every caption past the end, and no word about it. Typing a negative value lost "Cues removed before the start"\n'
+ 'the same way.\n\n'
+ 'The cause took a counter pass rather than reading: wrapping __vpParseCaptions499 and __vpCountLine showed the typed path\n'
+ 'computes the past-end count (n=3, same as the chips) and then throws it away - typedSet9391 calls apply(), which builds the\n'
+ 'whole sentence, and the next line replaces that sentence with one carrying neither count. The typed path builds the same\n'
+ 'sentence the chips do now.\n\n'
+ 'Guard: tests/round12995-the-typed-timing-names-the-counts.browser.cjs - both paths, both directions.\n';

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
  const line = '| 12995 | w11 | 2026-12-20 | Round 12995 (w11): the typed timing box names the lines a shift pushed past the end |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
}

const newBundle = null;

const TEST = 'tests/round12995-the-typed-timing-names-the-counts.browser.cjs';
const files = [
  'index.html',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12995.cjs',
  'scripts/land-12995.sh',
  TEST,
  'scripts/patch-12995.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12995.py'; });
execSync('python3 scripts/mkpatch.py scripts/patch-12995.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-12995.py');
