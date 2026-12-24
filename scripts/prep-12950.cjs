// Round 12950 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the Subtitles file card's load line counts the cues the browser kept and says nothing about the lines whose
// timing line it could not read - a ten-line .srt loaded as "Subtitles loaded: film.srt (5 lines)" with no word about the
// five lines that were dropped. The own-subtitle row beside it already names them for the same file.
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

// The row lives in the third bundle, not the first: find it by the code that owns it.
const html = fs.readFileSync(cwd + '/index.html', 'utf8');
const oldBundle = (html.match(/app-3\.[0-9a-f]{10}\.js/) || [])[0];
if (!oldBundle) throw new Error('index.html names no app-3 bundle');
const file = cwd + '/' + oldBundle;
let s = fs.readFileSync(file, 'utf8');

// 1. the counter, beside the converter that loses the lines
const HELPER_ANCHOR = '  function srtToVtt(text) {\n';
const HELPER = '  // Round 12950 (w11): a timing line the converter cannot normalise is handed to the browser as caption TEXT (round\n'
  + '  // 5901 keeps a bare arrow from being rewritten), so the cue it belonged to never exists and its words are gone. The\n'
  + '  // load line reported only the cues that survived - "Subtitles loaded: film.srt (5 lines)" for a ten-line file - as if\n'
  + '  // the file had five. The own-subtitle row beside it has named these since round 9683 ("N lines had a timing that\n'
  + '  // could not be read."); the same file told a person two different things depending on which row loaded it. This counts\n'
  + '  // the arrow lines whose two sides are not both readable times, using the same shape the converter tests.\n'
  + '  window.__vpBadTimingLines12950 = function (text) {\n'
  + '    var TS = /^\\s*(?:\\d+:)?\\d{1,2}:\\d{1,2}(?:[,.]\\d{1,3})?\\s*$/;\n'
  + '    var n = 0;\n'
  + '    String(text || "").replace(/^\\uFEFF/, "").replace(/\\r\\n?/g, "\\n").split("\\n").forEach(function (l) {\n'
  + '      if (l.indexOf("-->") < 0) return;\n'
  + '      var m = /^(\\s*)(\\S+)(\\s*-->\\s*)(\\S+)/.exec(l);\n'
  + '      if (!m) return;\n'
  + '      if (TS.test(m[2]) && TS.test(m[4])) return;\n'
  + '      // "A --> B" and "5 --> 10" are caption words with an arrow in them, not a broken timing.\n'
  + '      if (!/\\d\\s*:/.test(m[2] + m[4])) return;\n'
  + '      n++;\n'
  + '    });\n'
  + '    return n;\n'
  + '  };\n';

// 2. count on the text the converter is handed
const READ_OLD = '      var vtt = srtToVtt(subDecode(rd.result));\n';
const READ_NEW = '      var subRaw12950 = subDecode(rd.result);\n'
  + '      var badTiming12950 = window.__vpBadTimingLines12950 ? window.__vpBadTimingLines12950(subRaw12950) : 0;\n'
  + '      var vtt = srtToVtt(subRaw12950);\n';

// 3. the line that goes up straight away
const FIRST_OLD = '      setSubNote443("loaded", f.name);\n';
const FIRST_NEW = '      setSubNote443("loaded", f.name, { badTime: badTiming12950 });\n';

// 4. and the line the browser\'s cues rewrite a moment later
const CUES_OLD = '        setSubNote443("loaded", f.name, { n: cues.length, past: past9225, back: back9225, zero: shapes9230.zero || 0, blank: blank9225 });\n';
const CUES_NEW = '        setSubNote443("loaded", f.name, { n: cues.length, past: past9225, back: back9225, zero: shapes9230.zero || 0, blank: blank9225, badTime: badTiming12950 });\n';

// 5. the sentence, in the same place and words the own row uses
const PAINT_OLD = '    if (ex.blank) line += " " + window.__vpCountLine("1 line has no text.", "{n} lines have no text.", ex.blank, { n: ex.blank });\n';
const PAINT_NEW = PAINT_OLD
  + '    // Round 12950 (w11): the count above is the cues the browser kept, and on a file with unreadable timing lines that is\n'
  + '    // not the number of lines the file had. The row names the difference in the own row\'s words.\n'
  + '    if (ex.badTime) line += " " + window.__vpCountLine("1 line had a timing that could not be read.", "{n} lines had a timing that could not be read.", ex.badTime, { n: ex.badTime });\n';

if (s.indexOf('__vpBadTimingLines12950') >= 0) {
  console.log('prep: the row already names the lines it could not read');
} else {
  const steps = [
    ['the counter', HELPER_ANCHOR, HELPER + HELPER_ANCHOR],
    ['the read', READ_OLD, READ_NEW],
    ['the first line', FIRST_OLD, FIRST_NEW],
    ['the cue line', CUES_OLD, CUES_NEW],
    ['the sentence', PAINT_OLD, PAINT_NEW],
  ];
  for (const [what, OLD, NEW] of steps) {
    const c = s.split(OLD).length - 1;
    if (c !== 1) throw new Error(what + ' site was found ' + c + ' times, expected 1');
    s = s.replace(OLD, NEW);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the subtitle file card names the lines it could not read');
}

const NOTE_TITLE = '## Round 12950 - the subtitle file card names the lines it could not read';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'The five states the last report named, driven on the base with a real six-second local file in the player:\n\n'
+ '- A file that is not a subtitle at all (.txt renamed .srt): "No readable subtitles were found. Your previous subtitles are\n'
+ '  unchanged." Honest, and the previous file stayed loaded.\n'
+ '- An empty file: the same sentence, same behaviour.\n'
+ '- A valid file whose line is longer than any caption box: 2127 characters in, 2127 characters in the cue. Nothing is cut,\n'
+ '  and there is no box on this path to cut it - the words go to the video as a <track>.\n'
+ '- A second import over an existing one: one track, labelled with the new name, one cue. It replaces, and the line names the\n'
+ '  file that is now loaded.\n'
+ '- A file over 2 MB: "That subtitle file is too large (over 2 MB).", previous subtitles kept.\n'
+ '- Malformed timings: this is where the card was wrong. A ten-line .srt with four timing lines the converter cannot\n'
+ '  normalise loaded as "Subtitles loaded: film.srt (6 lines)" - the six cues the browser kept - and said nothing about the\n'
+ '  four lines that were dropped. The own-subtitle row beside it has said "N lines had a timing that could not be read."\n'
+ '  for the same file since round 9683, so the same file told a person two different things depending on which row loaded\n'
+ '  it.\n\n'
+ 'The count is one function beside the converter, testing the same shape the converter tests, and the sentence is the own\n'
+ 'row\'s own wording through the same __vpCountLine helper - so it is already translated into Hindi and Gujarati, and the\n'
+ 'two rows now say the same thing about the same file. A file whose arrow is an en dash is not counted: round 5901 settled\n'
+ 'that a line with no "-->" is caption text, and this row cannot tell that apart from a broken arrow without guessing.\n\n'
+ 'Guard: tests/round12950-the-subtitle-file-card-names-the-lines-it-could-not-read.browser.cjs.\n';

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
  const line = '| 12950 | w11 | 2026-12-20 | Round 12950 (w11): the subtitle file card names the lines it could not read |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
}

let newBundle = oldBundle;
{
  const body = fs.readFileSync(file, 'utf8');
  const want = 'app-3.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === oldBundle) console.log('unchanged: ' + oldBundle + ' already carries the hash of its content');
  else {
    fs.writeFileSync(cwd + '/' + want, body);
    fs.unlinkSync(file);
    const html2 = fs.readFileSync(cwd + '/index.html', 'utf8');
    if (html2.indexOf('"' + oldBundle + '"') < 0) throw new Error('index.html does not point at ' + oldBundle);
    fs.writeFileSync(cwd + '/index.html', html2.replace('"' + oldBundle + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      if (parts[0] === oldBundle) return want + ' ' + want.split('.')[1];
      return line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    console.log('renamed ' + oldBundle + ' -> ' + want + ' and relinked index.html');
    console.log('recorded ' + want + ' in scripts/bundles.manifest');
    newBundle = want;
  }
}
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-3\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
  if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
  fs.unlinkSync(f); console.log('prep: removed stray ' + f);
}

const TEST = 'tests/round12950-the-subtitle-file-card-names-the-lines-it-could-not-read.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12950.cjs',
  'scripts/land-12950.sh',
  TEST,
  'scripts/patch-12950.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12950.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12950.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12950.py');
