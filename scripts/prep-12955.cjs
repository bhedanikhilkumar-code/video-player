// Round 12955 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the own-subtitle row refused a file and said only that this file was unusable, while the file already loaded
// for that video stayed loaded and still worked. A person could not tell whether their subtitles had survived.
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

const html = fs.readFileSync(cwd + '/index.html', 'utf8');
const bundleOf = (prefix) => {
  const m = html.match(new RegExp(prefix + '\\.[0-9a-f]{10}\\.js'));
  if (!m) throw new Error('index.html names no ' + prefix + ' bundle');
  return m[0];
};
const old5 = bundleOf('app-5'), old1 = bundleOf('app-1');
const file5 = cwd + '/' + old5, file1 = cwd + '/' + old1;
let s5 = fs.readFileSync(file5, 'utf8');
let s1 = fs.readFileSync(file1, 'utf8');

// 1. the one helper, beside the row's own paint
const HELPER_ANCHOR = '  function paint() {\n';
const HELPER = '  // Round 12955 (w11): a refused file left the file already loaded for this video in place and said only that this\n'
  + '  // one was unusable, so a person could not tell whether the subtitles they had were still there. Measured on the base:\n'
  + '  // with good.srt loaded, picking a .txt renamed .srt said "No subtitle lines found in that file." - and the +0.5 s\n'
  + '  // chip straight after still worked on good.srt and read "Subtitles loaded: good.srt (3 lines) \u00b7 Shifted by +0.5\n'
  + '  // s". The file had never been touched and nothing said so. The <track> row beside it has said "Your previous\n'
  + '  // subtitles are unchanged." since round 499, so the same refusal told a person two different things depending on\n'
  + '  // which row refused it. One sentence, composed in one place, so every refusal this row makes says it.\n'
  + '  function refuseLine314(text) {\n'
  + '    var kept = !!(curVid && store[curVid]);\n'
  + '    return T(text) + (kept ? " " + T("Your previous subtitles are unchanged.") : "");\n'
  + '  }\n';

// 2. the too-large refusal
const BIG_OLD = '      msg.textContent = T(refuse314) + " " + T("The \\u201cLoad .srt / .vtt / .ass / .ssa / .lrc file\\u201d row takes it up to 2 MB.");\n'
  + '      toast(T(refuse314));\n';
const BIG_NEW = '      msg.textContent = refuseLine314(refuse314) + " " + T("The \\u201cLoad .srt / .vtt / .ass / .ssa / .lrc file\\u201d row takes it up to 2 MB.");\n'
  + '      toast(refuseLine314(refuse314));\n';

// 3. the file with no readable lines
const NONE_OLD = '      if (!cues.length) { refuse314 = "No subtitle lines found in that file."; msg.dataset.for = ""; msg.textContent = T(refuse314); toast(T(refuse314)); return; }\n';
const NONE_NEW = '      if (!cues.length) { refuse314 = "No subtitle lines found in that file."; msg.dataset.for = ""; msg.textContent = refuseLine314(refuse314); toast(refuseLine314(refuse314)); return; }\n';

// 4. the file that could not be read at all
const ERR_OLD = '    rd.onerror = function () { refuse314 = "File could not be read."; msg.dataset.for = ""; msg.textContent = T(refuse314); toast(T(refuse314)); };\n';
const ERR_NEW = '    rd.onerror = function () { refuse314 = "File could not be read."; msg.dataset.for = ""; msg.textContent = refuseLine314(refuse314); toast(refuseLine314(refuse314)); };\n';

// 5. the language switch repaints the refusal, so it composes it the same way
const RELANG_OLD = 'msg.textContent = T(refuse314 || (curVid && evicted314[curVid] ? "The subtitle file for this video was dropped - this tab keeps files for five videos." : "Subtitles file stays in this tab only - nothing is uploaded."));';
const RELANG_NEW = 'msg.textContent = refuse314 ? refuseLine314(refuse314) : T(curVid && evicted314[curVid] ? "The subtitle file for this video was dropped - this tab keeps files for five videos." : "Subtitles file stays in this tab only - nothing is uploaded.");';

// 6. the sentence in Hindi and Gujarati, in the table the <track> row's version of it already lives in
const TR_NEW = "    'Your previous subtitles are unchanged.':['पहले वाले सबटाइटल नहीं बदले हैं.','પહેલાંના સબટાઇટલ બદલાયા નથી.'],";

if (s5.indexOf('refuseLine314') >= 0) {
  console.log('prep: the row already says a refused file left the previous subtitles alone');
} else {
  const steps = [
    ['the helper', HELPER_ANCHOR, HELPER + HELPER_ANCHOR],
    ['the too-large refusal', BIG_OLD, BIG_NEW],
    ['the no-lines refusal', NONE_OLD, NONE_NEW],
    ['the unreadable refusal', ERR_OLD, ERR_NEW],
    ['the language repaint', RELANG_OLD, RELANG_NEW],
  ];
  for (const [what, OLD, NEW] of steps) {
    const c = s5.split(OLD).length - 1;
    if (c !== 1) throw new Error(what + ' site was found ' + c + ' times, expected 1');
    s5 = s5.replace(OLD, NEW);
  }
  fs.writeFileSync(file5, s5);
  execSync('node --check ' + JSON.stringify(file5), { stdio: 'inherit' });
  console.log('prep: the own subtitle row says a refused file left the previous subtitles alone');
}

if (s1.indexOf("'Your previous subtitles are unchanged.':[") >= 0) {
  console.log('prep: the standalone sentence is already in the translation table');
} else {
  const line = s1.split('\n').find((l) => l.trim().indexOf("'No readable subtitles were found. Your previous subtitles are unchanged.':[") === 0);
  if (!line) throw new Error('the <track> row\'s version of the sentence was not found in the table');
  const c = s1.split(line).length - 1;
  if (c !== 1) throw new Error('the <track> row\'s sentence line was found ' + c + ' times, expected 1');
  s1 = s1.replace(line, line + '\n' + TR_NEW);
  fs.writeFileSync(file1, s1);
  execSync('node --check ' + JSON.stringify(file1), { stdio: 'inherit' });
  console.log('prep: the standalone sentence is in the table in Hindi and Gujarati');
}

const NOTE_TITLE = '## Round 12955 - the own subtitle row says a refused file left the previous file alone';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Driving the own-subtitle row through the five states the <track> row was driven through:\n\n'
+ '- A .txt renamed .srt: "No subtitle lines found in that file." The file already loaded stayed loaded - the +0.5 s chip\n'
+ '  straight after still worked on it and read "Subtitles loaded: good.srt (3 lines) \u00b7 Shifted by +0.5 s" - and nothing\n'
+ '  said so. That is the defect: a person cannot tell whether the subtitles they were relying on survived, and they did.\n'
+ '- An empty file: the same sentence, the same silent survival.\n'
+ '- A valid file whose line is longer than any box: loaded whole, "Subtitles loaded: long.srt (1 line)". No cut.\n'
+ '- A second import over an existing one: replaces, "Subtitles loaded: second.srt (1 line)".\n'
+ '- Malformed timings: "Subtitles loaded: bad.srt (3 lines)" for a five-line file - two lines went and the row did not say\n'
+ '  which or how many, although the same row has a badTime count since round 9683 and the <track> row now names them. That\n'
+ '  is the next round, not this one.\n\n'
+ 'This round is the refusal sentence: one helper composes every refusal this row makes - the wrong file, the empty file,\n'
+ 'the unreadable file and the file over 600 KB - and adds "Your previous subtitles are unchanged." only when a file really\n'
+ 'is still loaded, so a video with nothing loaded earns no false reassurance. The language switch repaints the same way,\n'
+ 'and the sentence is translated (hi "\u092a\u0939\u0932\u0947 \u0935\u093e\u0932\u0947 \u0938\u092c\u091f\u093e\u0907\u091f\u0932 \u0928\u0939\u0940\u0902 \u092c\u0926\u0932\u0947 \u0939\u0948\u0902.", gu "\u0aaa\u0ab9\u0ac7\u0ab2\u0abe\u0a82\u0aa8\u0abe \u0ab8\u0aac\u0a9f\u0abe\u0a87\u0a9f\u0ab2 \u0aac\u0aa6\u0ab2\u0abe\u0aaf\u0abe \u0aa8\u0aa5\u0ac0.").\n\n'
+ 'Guard: tests/round12955-the-own-subtitle-row-says-the-previous-file-is-kept.browser.cjs.\n';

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
  const line = '| 12955 | w11 | 2026-12-20 | Round 12955 (w11): the own subtitle row says a refused file left the previous file alone |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
}

const renamed = {};
{
  const htmlNow = () => fs.readFileSync(cwd + '/index.html', 'utf8');
  const relink = (prefix) => {
    const cur = (htmlNow().match(new RegExp(prefix + '\\.[0-9a-f]{10}\\.js')) || [])[0];
    if (!cur) throw new Error('index.html lost its ' + prefix + ' bundle');
    const body = fs.readFileSync(cwd + '/' + cur, 'utf8');
    const want = prefix + '.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
    if (want === cur) { console.log('unchanged: ' + cur + ' already carries the hash of its content'); renamed[prefix] = { from: cur, to: cur }; return; }
    fs.writeFileSync(cwd + '/' + want, body);
    fs.unlinkSync(cwd + '/' + cur);
    fs.writeFileSync(cwd + '/index.html', htmlNow().replace('"' + cur + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      if (parts[0] === cur) return want + ' ' + want.split('.')[1];
      return line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    console.log('renamed ' + cur + ' -> ' + want + ' and relinked index.html');
    renamed[prefix] = { from: cur, to: want };
  };
  relink('app-1');
  relink('app-5');
  for (const prefix of ['app-1', 'app-5']) {
    for (const f of fs.readdirSync(cwd)) {
      if (!new RegExp('^' + prefix + '\\.[0-9a-f]{10}\\.js$').test(f) || f === renamed[prefix].to) continue;
      let tracked = false;
      try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
      if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
      fs.unlinkSync(f); console.log('prep: removed stray ' + f);
    }
  }
}

const TEST = 'tests/round12955-the-own-subtitle-row-says-the-previous-file-is-kept.browser.cjs';
const files = [
  'index.html',
  renamed['app-1'].to,
  renamed['app-5'].to,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12955.cjs',
  'scripts/land-12955.sh',
  TEST,
  'scripts/patch-12955.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12955.py'; })
  .concat([renamed['app-1'].from, renamed['app-5'].from]);
execSync('python3 scripts/mkpatch.py scripts/patch-12955.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + renamed['app-1'].from + ' ' + renamed['app-5'].from);
console.log('patch scripts/patch-12955.py');
