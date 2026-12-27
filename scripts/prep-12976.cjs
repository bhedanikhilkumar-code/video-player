// Round 12976 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the Subtitle folder match card's warning said "Some files were skipped (SRT/VTT, up to 2 MB each, 200 files
// maximum)." and never how many or which rule took them, while the card had both numbers in hand.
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
const old1 = (html.match(/app-1\.[0-9a-f]{10}\.js/) || [])[0];
if (!old1) throw new Error('index.html names no app-1 bundle');
const file1 = cwd + '/' + old1;
let s1 = fs.readFileSync(file1, 'utf8');

// 1. count what each rule took, where the files are filtered
const CHANGE_OLD = "    $('batchFiles276').addEventListener('change',function(){var all=Array.from(this.files||[]);files=all.filter(function(f){return /\\.(srt|vtt)$/i.test(f.name)&&f.size<=2*1024*1024;}).slice(0,200);rejected=files.length!==all.length;this.value='';match();});";
const CHANGE_NEW = "    // Round 12976 (w11): the warning said \"Some files were skipped\" and never how many or which rule took them, while the\n"
  + "    // card had the whole list in hand. Measured on the base: one exact match, one file over 2 MB and one .txt read\n"
  + "    // \"Subtitle files in this session: 1\" beside that sentence, so a person could not tell whether one file had been\n"
  + "    // dropped or three. Each rule is counted here and the warning names the number and the reasons that actually applied.\n"
  + "    $('batchFiles276').addEventListener('change',function(){var all=Array.from(this.files||[]);var type276=0,big276=0;all.forEach(function(f){if(!/\\.(srt|vtt)$/i.test(f.name))type276++;else if(f.size>2*1024*1024)big276++;});files=all.filter(function(f){return /\\.(srt|vtt)$/i.test(f.name)&&f.size<=2*1024*1024;}).slice(0,200);skip276={type:type276,big:big276,cap:Math.max(0,all.length-type276-big276-files.length)};rejected=files.length!==all.length;this.value='';match();});";

// 2. the sentence, built from those counts
const WARN_OLD = "$('batchWarning276').textContent=T(files.length?'Some files were skipped (SRT/VTT, up to 2 MB each, 200 files maximum).':'Nothing was added: only SRT/VTT files under 2 MB are used, up to 200 files.');";
const WARN_NEW = "$('batchWarning276').textContent=files.length?skipLine276():T('Nothing was added: only SRT/VTT files under 2 MB are used, up to 200 files.');";

// 3. the builder, beside the card's own paint
const PAINT_ANCHOR = "    function paint(){box.querySelector('summary').textContent=T('Subtitle folder match');";
const PAINT_NEW = "    // Round 12976 (w11): one sentence, the number and the reasons that applied, in the app's own counted words.\n"
  + "    var skip276=null;\n"
  + "    function skipLine276(){\n"
  + "      var d=skip276||{},parts=[];\n"
  + "      if(d.type)parts.push(window.__vpCountLine('1 was not an SRT or VTT file','{n} were not SRT or VTT files',d.type,{n:d.type}));\n"
  + "      if(d.big)parts.push(window.__vpCountLine('1 was over 2 MB','{n} were over 2 MB',d.big,{n:d.big}));\n"
  + "      if(d.cap)parts.push(window.__vpCountLine('1 was past the 200-file limit','{n} were past the 200-file limit',d.cap,{n:d.cap}));\n"
  + "      if(!parts.length)return T('Some files were skipped (SRT/VTT, up to 2 MB each, 200 files maximum).');\n"
  + "      var n=d.type+d.big+d.cap;\n"
  + "      return window.__vpCountLine('1 file was skipped:','{n} files were skipped:',n,{n:n})+' '+parts.join(', ')+'.';\n"
  + "    }\n"
  + PAINT_ANCHOR;

const TR_ANCHOR = '"Nothing was added: only SRT/VTT files under 2 MB are used, up to 200 files.":';
const TR_NEW = "    '1 file was skipped:':['1 फ़ाइल छोड़ी गई:','1 ફાઇલ છોડી ગઈ:'],\n"
  + "    '{n} files were skipped:':['{n} फ़ाइलें छोड़ी गईं:','{n} ફાઇલો છોડી ગઈ:'],\n"
  + "    '1 was not an SRT or VTT file':['1 SRT या VTT फ़ाइल नहीं थी','1 SRT કે VTT ફાઇલ નહોતી'],\n"
  + "    '{n} were not SRT or VTT files':['{n} SRT या VTT फ़ाइलें नहीं थीं','{n} SRT કે VTT ફાઇલો નહોતી'],\n"
  + "    '1 was over 2 MB':['1 2 MB से बड़ी थी','1 2 MB થી મોટી હતી'],\n"
  + "    '{n} were over 2 MB':['{n} 2 MB से बड़ी थीं','{n} 2 MB થી મોટી હતી'],\n"
  + "    '1 was past the 200-file limit':['1 200 फ़ाइलों की सीमा से आगे थी','1 200 ફાઇલોની મર્યાદાથી આગળ હતી'],\n"
  + "    '{n} were past the 200-file limit':['{n} 200 फ़ाइलों की सीमा से आगे थीं','{n} 200 ફાઇલોની મર્યાદાથી આગળ હતી'],";

function swap(s, what, OLD, NEW) {
  const c = s.split(OLD).length - 1;
  if (c !== 1) throw new Error(what + ' site was found ' + c + ' times, expected 1');
  return s.replace(OLD, NEW);
}

if (s1.indexOf('skipLine276') >= 0) {
  console.log('prep: the card already says how many it skipped');
} else {
  s1 = swap(s1, 'the change site', CHANGE_OLD, CHANGE_NEW);
  s1 = swap(s1, 'the warning site', WARN_OLD, WARN_NEW);
  s1 = swap(s1, 'the paint site', PAINT_ANCHOR, PAINT_NEW);
  const line = s1.split('\n').find((l) => l.trim().indexOf(TR_ANCHOR) === 0);
  if (!line) throw new Error('the card\'s own sentence line was not found in the table');
  s1 = swap(s1, 'the sentence line', line, line + '\n' + TR_NEW);
  fs.writeFileSync(file1, s1);
  execSync('node --check ' + JSON.stringify(file1), { stdio: 'inherit' });
  console.log('prep: the card says how many files it skipped and why');
}

const NOTE_TITLE = '## Round 12976 - the folder card says how many files it skipped and why';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Measured on the base: a folder of one exact match, one file over 2 MB and one .txt read "Subtitle files in this session: 1"\n'
+ 'beside "Some files were skipped (SRT/VTT, up to 2 MB each, 200 files maximum)." The count said one, the warning said\n'
+ 'something had gone, and neither said how many or which rule took them - while the card had the whole list in hand.\n\n'
+ 'Each rule is counted where the files are filtered and the warning names the number and the reasons that actually applied:\n'
+ '"2 files were skipped: 1 was not an SRT or VTT file, 1 was over 2 MB." A folder past the 200-file cap says so by that name.\n'
+ 'The all-rejected branch keeps its existing sentence, which already says nothing was added.\n\n'
+ 'Guard: tests/round12976-the-folder-card-says-how-many-it-skipped.browser.cjs.\n';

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
  const line = '| 12976 | w11 | 2026-12-20 | Round 12976 (w11): the folder card says how many files it skipped and why |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
}

let newBundle = old1;
{
  const body = fs.readFileSync(file1, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === old1) console.log('unchanged: ' + old1 + ' already carries the hash of its content');
  else {
    fs.writeFileSync(cwd + '/' + want, body);
    fs.unlinkSync(file1);
    const html2 = fs.readFileSync(cwd + '/index.html', 'utf8');
    fs.writeFileSync(cwd + '/index.html', html2.replace('"' + old1 + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      if (parts[0] === old1) return want + ' ' + want.split('.')[1];
      return line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    console.log('renamed ' + old1 + ' -> ' + want + ' and relinked index.html');
    newBundle = want;
  }
  for (const f of fs.readdirSync(cwd)) {
    if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
    let tracked = false;
    try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
    if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
    fs.unlinkSync(f); console.log('prep: removed stray ' + f);
  }
}

const TEST = 'tests/round12976-the-folder-card-says-how-many-it-skipped.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12976.cjs',
  'scripts/land-12976.sh',
  TEST,
  'scripts/patch-12976.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12976.py'; }).concat([old1]);
execSync('python3 scripts/mkpatch.py scripts/patch-12976.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old1);
console.log('patch scripts/patch-12976.py');
