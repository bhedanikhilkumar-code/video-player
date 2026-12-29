// Round 12962 (worker 14): one sentence, one action, at "A new version is ready".
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-offer-moment.cjs: at that moment the chip answers
// with the sentence and no control, a return to the tab raises the app's own note with the SAME sentence plus one "Reload now" chip,
// and both stay on screen together - the person is told twice and can act once. /downloads/probe-note-focus.cjs then showed the note
// survives focus (shown true, opacity 1, focus held for four seconds) and that Enter on the Reload chip reloads the page, so a press
// on the update chip can hand the person to that control instead of printing the sentence a second time.
//
// The repair, and it is main's third option: when the note is up carrying that sentence and its Reload now chip, the chip writes no
// second line and moves focus to the note's control. Without the note up, the chip answers exactly as it did.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const oldSha = crypto.createHash('sha256').update(execSync('git show HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');

const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

if (s.indexOf('offer12528') >= 0) {
  console.log('prep: the chip already hands a press to the note');
} else {
  const start = '        uMsg.textContent = t;\n';
  if (s.split(start).length - 1 !== 1) throw new Error('the chip answer site was not found exactly once');
  const a = s.indexOf(start);
  const end = s.indexOf('\n      }', a);
  if (end < 0) throw new Error('the chip answer block has no end');
  const oldBlock = s.slice(a, end);
  if (oldBlock.indexOf('vp-chipmsg-ready12528') < 0 || oldBlock.indexOf('vp-chipmsg-ok12528') < 0) throw new Error('the chip answer block is not the one this round expects');
  const newBlock = '        // Round 12962 (worker 14): when the app\'s own note is already on screen with the same sentence and its\n' +
    '        // Reload now control, this chip does not say it a second time - the press moves focus to that control instead, so one\n' +
    '        // sentence is on screen with one action and the press still does something a person can see and use. Without the note\n' +
    '        // up, the chip answers exactly as it did. The note is a fixed box, so there is nothing to scroll into view.\n' +
    '        var note12528 = document.getElementById("vpToast");\n' +
    '        var offer12528 = (t === T("A new version is ready - reload the page to use it.") && note12528 && note12528.classList.contains("show")) ? note12528.querySelector("button.vp-offer") : null;\n' +
    '        var chipClear12528 = "vp-chipmsg-checking12528";\n' +
    '        if (offer12528) {\n' +
    '          uMsg.textContent = "";\n' +
    '          uMsg.classList.remove(chipClear12528, "vp-chipmsg-ok12528", "vp-chipmsg-ready12528", "vp-chipmsg-failed12528");\n' +
    '          try { offer12528.focus({ preventScroll: true }); } catch (e) { try { offer12528.focus(); } catch (e2) {} }\n' +
    '        } else {\n' +
    '          uMsg.textContent = t;\n' +
    '          uMsg.classList.remove(chipClear12528, "vp-chipmsg-ok12528", "vp-chipmsg-ready12528", "vp-chipmsg-failed12528");\n' +
    '          uMsg.classList.add(t === T("A new version is ready - reload the page to use it.") ? "vp-chipmsg-ready12528" :\n' +
    '            (t === T("You have the latest version.") ? "vp-chipmsg-ok12528" : "vp-chipmsg-failed12528"));\n' +
    '        }';
  s = s.slice(0, a) + newBlock + s.slice(end);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the chip hands a press to the note when the note is already saying it');
}

// The rename relink does, done here (the same four steps prep-12870.cjs uses).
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
    console.log('recorded ' + want + ' in scripts/bundles.manifest');
    newBundle = want;
  }
}

// The picture the round is decided by: the note with its one Reload now control, focused.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/note-offer-focused-after.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-one-sentence-one-action.png';
fs.copyFileSync(shot, evidenceDir + '/' + rel.split('/').pop());
const sha = crypto.createHash('sha256').update(fs.readFileSync(evidenceDir + '/' + rel.split('/').pop())).digest('hex');
console.log('evidence ' + rel + ' ' + sha);
console.log('WHOLEFILE_11 = "' + rel + ' absent ' + sha + '"');

const namedBundle = bundleName();
if (namedBundle !== newBundle) throw new Error('index.html names ' + namedBundle + ' but the rename produced ' + newBundle);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
  if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
  fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f);
}
console.log('WHOLEFILE_1 = "' + oldBundle + ' ' + oldSha + ' absent"');
console.log('delete ' + oldBundle);
console.log('base ' + base);
console.log('old ' + oldBundle + ' ' + oldSha);
console.log('new ' + newBundle);

const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', newBundle, 'scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel].join(' '));
