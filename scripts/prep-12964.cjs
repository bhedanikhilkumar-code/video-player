// Round 12964 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the Subtitle folder match card inferred which source was in front from three DOM states that disagree with
// each other. It matched a local file for a link video that had taken over, and told someone with a link open to choose a
// video. The app now says which source is in front in one place, and the card reads it.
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
const bundleOf = (p) => {
  const m = html.match(new RegExp(p + '\\.[0-9a-f]{10}\\.js'));
  if (!m) throw new Error('index.html names no ' + p + ' bundle');
  return m[0];
};
const old1 = bundleOf('app-1'), old3 = bundleOf('app-3');
const file1 = cwd + '/' + old1, file3 = cwd + '/' + old3;
let s1 = fs.readFileSync(file1, 'utf8');
let s3 = fs.readFileSync(file3, 'utf8');

// 1. the app says which source is in front, in the one place that knows: show(url, local)
const SHOW_OLD = '  var baseShowPv = show;\n  show = function (url, local) {\n    baseShowPv(url, local);\n';
const SHOW_NEW = '  var baseShowPv = show;\n  show = function (url, local) {\n'
  + '    // Round 12964 (w11): every source the player shows passes through here, and `local` is the only thing in the app that\n'
  + '    // knows whether it is a device file or a link. The subtitle-folder card used to infer it from the DOM and got it wrong\n'
  + '    // both ways (the local element keeps its blob src and its file name after a link takes over; the frame keeps its\n'
  + '    // iframe after a local file does). One place says it now and the card reads it. The local file name is left alone:\n'
  + '    // positions, speeds and the local queue all read it.\n'
  + '    window.__vpSourceLocal = !!local;\n'
  + '    baseShowPv(url, local);\n';

// 2. the card reads that instead of the DOM, and says what it is for when a link is in front
const CARD_OLD = "    function match(){matches=[];detail='';if(!files.length){state='';paint();return;}var name=v.dataset.fileName276;if(!name){state='Choose a video to match subtitles.';paint();return;}";
const CARD_NEW = "    // Round 12964 (w11): this card matched against the last local file's name whether or not that file was the video in\n"
  + "    // the player. Measured on the base: with film.mp4 open and film.srt picked it read \"Matched subtitle film.srt\";\n"
  + "    // opening a YouTube link over it left that sentence and its chip standing - a match for a video that was not\n"
  + "    // playing - and with a link open and no local file ever chosen it said \"Choose a video to match subtitles.\" to\n"
  + "    // someone who had chosen one. Both faces are one cause: the source was inferred from the DOM. It is read from\n"
  + "    // window.__vpSourceLocal now, and when a link is the one in front the row says what this card is for.\n"
  + "    function match(){matches=[];detail='';if(!files.length){state='';paint();return;}var name=window.__vpSourceLocal===true?v.dataset.fileName276:'';if(!name){state=window.__vpSourceLocal===false?'This card matches local video files. A link has no file name to match.':'Choose a video to match subtitles.';paint();return;}";

// 3. a link is the other source: loadVideo is the path that puts one in the player
const LINK_OLD = '  function loadVideo(startSec, endSec, queueIndex, autoplay, queueId8965) {\n    if (playbackCovered345()) return;\n';
const LINK_NEW = '  function loadVideo(startSec, endSec, queueIndex, autoplay, queueId8965) {\n'
  + '    // Round 12964 (w11): a link never goes through show(url, local), which is where a device file says what it is, so the\n'
  + '    // one place that says which source is in front is written here too. Without this the card still read "no video yet"\n'
  + '    // with a link playing.\n'
  + '    window.__vpSourceLocal = false;\n'
  + '    if (playbackCovered345()) return;\n';

const TR_ANCHOR = '"Nothing was added: only SRT/VTT files under 2 MB are used, up to 200 files.":';
const TR_NEW = "    'This card matches local video files. A link has no file name to match.':['यह कार्ड सिर्फ़ लोकल वीडियो फ़ाइलों से मिलाता है. लिंक के पास मिलाने के लिए फ़ाइल नाम नहीं होता.','આ કાર્ડ ફક્ત લોકલ વિડિયો ફાઇલો સાથે મેળ કરે છે. લિંક પાસે મેળ કરવા ફાઇલ નામ હોતું નથી.'],";

function swap(s, what, OLD, NEW) {
  const c = s.split(OLD).length - 1;
  if (c !== 1) throw new Error(what + ' site was found ' + c + ' times, expected 1');
  return s.replace(OLD, NEW);
}

if (s3.indexOf('window.__vpSourceLocal = !!local;') >= 0) {
  console.log('prep: the app already says which source is in front');
} else {
  s3 = swap(s3, 'the show site', SHOW_OLD, SHOW_NEW);
  fs.writeFileSync(file3, s3);
  execSync('node --check ' + JSON.stringify(file3), { stdio: 'inherit' });
  console.log('prep: show() records whether the source in front is a device file or a link');
}

if (s1.indexOf('window.__vpSourceLocal = false;') >= 0) {
  console.log('prep: loadVideo already records that a link is in front');
} else {
  s1 = swap(s1, 'the link site', LINK_OLD, LINK_NEW);
  console.log('prep: loadVideo records that a link is in front');
}
if (s1.indexOf('window.__vpSourceLocal===true') >= 0) {
  console.log('prep: the card already reads the source');
} else {
  s1 = swap(s1, 'the card site', CARD_OLD, CARD_NEW);
  console.log('prep: the card reads the source instead of guessing it from the DOM');
}
if (s1.indexOf("'This card matches local video files. A link has no file name to match.':[") >= 0) {
  console.log('prep: the sentence is already in the table');
} else {
  const line = s1.split('\n').find((l) => l.trim().indexOf(TR_ANCHOR) === 0);
  if (!line) throw new Error('the card\'s own sentence line was not found in the table');
  s1 = swap(s1, 'the sentence line', line, line + '\n' + TR_NEW);
  console.log('prep: the sentence is in the table in Hindi and Gujarati');
}
fs.writeFileSync(file1, s1);
execSync('node --check ' + JSON.stringify(file1), { stdio: 'inherit' });

const NOTE_TITLE = '## Round 12964 - the folder card reads which source is in front';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Driving the Subtitle folder match card, which had never been driven:\n\n'
+ '- No video at all: "Choose a video to match subtitles." True.\n'
+ '- A YouTube link open, no local file ever: the same sentence, although a video was chosen.\n'
+ '- film.mp4 open with film.srt picked: "Matched subtitle film.srt", one chip. True.\n'
+ '- Then a link opened over it: still "Matched subtitle film.srt" with the chip - a match for a video that was not in the\n'
+ '  player.\n'
+ '- Two candidates for one video (film.srt and film.en.srt): count 2, "Matched subtitle film.srt", one chip. The second is\n'
+ '  counted and never offered, although the hint says language-suffixed versions are offered, not guessed. Left for its own\n'
+ '  round: a count that includes something the card then refuses to offer.\n'
+ '- Mixed folder (exact, over 2 MB, a .txt): count 1, matched, warning "Some files were skipped (SRT/VTT, up to 2 MB each,\n'
+ '  200 files maximum)." It does not say how many. Vague rather than false; also its own round.\n'
+ '- A name differing only by case (FILM.SRT): matched. Correct.\n'
+ '- Nothing matching: "No filename match for this video." Correct.\n'
+ '- 250 valid files: count 200, warning shown. Correct about the cap.\n\n'
+ 'The first two bad readings are one cause. The card inferred the source from the DOM, and measured, the DOM does not say:\n'
+ 'after a link takes over #lpVideo keeps hidden=false, its blob src and its file name, and after a local file takes over\n'
+ '#frameBox keeps its iframe. The app knew all along - show(url, local) is called with the answer - so it records that in one\n'
+ 'place (window.__vpSourceLocal) and the card reads it. The local file name is deliberately left alone: positions, speeds and\n'
+ 'the local queue read it, and clearing it would trade a visible defect for an invisible one.\n\n'
+ 'Both faces are asserted as a pair in the guard, so neither can pass while the other rots.\n\n'
+ 'Guard: tests/round12964-the-folder-card-stops-matching-a-file-that-is-not-in-front.browser.cjs.\n';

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
  const line = '| 12964 | w11 | 2026-12-20 | Round 12964 (w11): the folder card reads which source is in front |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
}

const renamed = {};
{
  const htmlNow = () => fs.readFileSync(cwd + '/index.html', 'utf8');
  const relink = (p) => {
    const cur = (htmlNow().match(new RegExp(p + '\\.[0-9a-f]{10}\\.js')) || [])[0];
    if (!cur) throw new Error('index.html lost its ' + p + ' bundle');
    const body = fs.readFileSync(cwd + '/' + cur, 'utf8');
    const want = p + '.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
    renamed[p] = { from: cur, to: cur };
    if (want === cur) { console.log('unchanged: ' + cur + ' already carries the hash of its content'); return; }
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
    renamed[p] = { from: cur, to: want };
  };
  relink('app-1');
  relink('app-3');
  for (const p of ['app-1', 'app-3']) {
    for (const f of fs.readdirSync(cwd)) {
      if (!new RegExp('^' + p + '\\.[0-9a-f]{10}\\.js$').test(f) || f === renamed[p].to) continue;
      let tracked = false;
      try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
      if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
      fs.unlinkSync(f); console.log('prep: removed stray ' + f);
    }
  }
}

const TEST = 'tests/round12964-the-folder-card-stops-matching-a-file-that-is-not-in-front.browser.cjs';
const files = [
  'index.html',
  renamed['app-1'].to,
  renamed['app-3'].to,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12964.cjs',
  'scripts/land-12964.sh',
  TEST,
  'scripts/patch-12964.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12964.py'; })
  .concat([renamed['app-1'].from, renamed['app-3'].from]);
execSync('python3 scripts/mkpatch.py scripts/patch-12964.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + renamed['app-1'].from + ' ' + renamed['app-3'].from);
console.log('patch scripts/patch-12964.py');
