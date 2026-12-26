// Round 14035 (queue lane): a list that could not be read does not say "nothing here yet", and a Clear that has nothing to
// clear says so. Idempotent; both targets asserted in the bundle that carries them.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/qblocked';
const root = path.resolve(process.argv[2] || '.');
const B1 = /app-1\.[0-9a-f]{10}\.js/;
const namedIn = (text, re, what) => { const m = text.match(re); if (!m) throw new Error('index.html names no ' + what); return m[0]; };
const html = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14035.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, 'tests', 'round14035-a-list-that-could-not-be-read-says-so.browser.cjs'));
fs.copyFileSync(path.join(HERE, 'guard2.test.cjs'), path.join(root, 'tests', 'round14035-clear-an-empty-queue-says-so.browser.cjs'));

const headHtml = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
const before1 = namedIn(headHtml, B1, 'app-1 bundle');
const tree1 = namedIn(html(), B1, 'app-1 bundle');

const p1 = path.join(root, tree1);
let s1 = fs.readFileSync(p1, 'utf8');

// ---- app-1 (a): every list in the library says the read was blocked instead of blaming an empty list
const MARK_A = '// Round 14035: a list the browser would not let the app read';
if (s1.indexOf(MARK_A) >= 0) {
  console.log('prep: the lists already say when the read was blocked');
} else {
  const ANCHOR_A = 'function fillList(ul, items, emptyText, actionLabel, onAction, onOpen, extraAction, emptyIcon, emptyActions, showAge) {\n    ul.textContent = "";\n';
  if (s1.indexOf(ANCHOR_A) < 0) throw new Error('app-1 does not carry fillList as this round edits it');
  const NEW_A = ANCHOR_A +
'    // Round 14035: a list the browser would not let the app read drew its own "nothing here yet" line over a store it was\n' +
'    // not allowed to open, so a person who saved videos yesterday was told they had none. Round 13974 answered this on the\n' +
'    // local shelf; the library asks the store directly at paint time and says the same thing, in the same words.\n' +
'    var blocked14035 = false;\n' +
'    try { localStorage.getItem("vp-library.v1"); } catch (e14035) { blocked14035 = true; window.__vpReadBlocked13974 = true; }\n' +
'    if (blocked14035) emptyText = T("Could not read this device\'s storage - the browser is blocking it.");\n';
  s1 = s1.replace(ANCHOR_A, NEW_A);
  console.log('prep: the lists say when the read was blocked');
}

// ---- app-1 (b): the continue card's own empty sentence, which is a static label rather than a list row
const MARK_B2 = '// Round 14035: the continue card says when the read was blocked';
if (s1.indexOf(MARK_B2) >= 0) {
  console.log('prep: the continue card already says when the read was blocked');
} else {
  const ANCHOR_C = 'var ul = $("continueList"); ul.innerHTML = "";';
  if (s1.indexOf(ANCHOR_C) < 0) throw new Error('app-1 does not carry renderContinue as this round edits it');
  const NEW_C = ANCHOR_C + ' // Round 14035: the continue card\'s empty sentence is a static label, so a blocked store left it telling the person to watch something that could never be saved. It says the storage card\'s words instead.\n' +
'    var blockedC14035 = false; try { localStorage.getItem("vp-library.v1"); } catch (eC14035) { blockedC14035 = true; window.__vpReadBlocked13974 = true; }\n' +
'    var ceTx14035 = $("continueEmptyTx"); if (ceTx14035) ceTx14035.textContent = T(blockedC14035 ? "Could not read this device\'s storage - the browser is blocking it." : "Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here.");';
  s1 = s1.replace(ANCHOR_C, NEW_C);
  console.log('prep: the continue card says when the read was blocked');
}

// ---- app-1 (c): Clear with nothing in the queue says why, like the Clear queue chip does
const MARK_B = '// Round 14035: Clear with nothing to clear';
if (s1.indexOf(MARK_B) >= 0) {
  console.log('prep: Clear already says when the queue is empty');
} else {
  // The Clear row was rewritten by another lane mid-round (it grew a vpConfirm question), so this anchors on the listener
  // itself and inserts before whatever the handler now does first - a changed sentence inside it cannot break the round.
  const mB = s1.match(/clearQueueBtn\.addEventListener\("click", (?:async )?function \(\) \{/);
  if (!mB) throw new Error('app-1 does not carry the Clear handler as this round edits it');
  const at = mB.index + mB[0].length;
  s1 = s1.slice(0, at) + ' // Round 14035: with nothing in the queue this row asked "Clear the queue? 0 videos will be removed." and then saved the empty queue - a question about nothing. It answers the way the Clear queue chip already does.\n    if (!lib.queue.length) { toast(T("The queue is already empty.")); return; }' + s1.slice(at);
  console.log('prep: Clear says when the queue is empty');
}
fs.writeFileSync(p1, s1);
execFileSync('node', ['--check', p1], { cwd: root, stdio: 'inherit' });

const renamed = {};
{
  const want = 'app-1.' + crypto.createHash('sha1').update(fs.readFileSync(p1, 'utf8')).digest('hex').slice(0, 10) + '.js';
  renamed[tree1] = want;
  if (want === tree1) console.log('prep: ' + tree1 + ' did not move');
  else {
    fs.writeFileSync(path.join(root, want), fs.readFileSync(p1, 'utf8'));
    fs.unlinkSync(p1);
    console.log('prep: renamed ' + tree1 + ' -> ' + want);
  }
}
{
  let h2 = html();
  for (const [oldName, newName] of Object.entries(renamed)) {
    if (oldName === newName) continue;
    if (h2.indexOf('"' + oldName + '"') < 0) throw new Error('index.html does not point at ' + oldName);
    h2 = h2.replace('"' + oldName + '"', '"' + newName + '"');
  }
  fs.writeFileSync(path.join(root, 'index.html'), h2);
  const manPath = path.join(root, 'scripts', 'bundles.manifest');
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    if (renamed[parts[0]]) return renamed[parts[0]] + ' ' + renamed[parts[0]].split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
}
for (const f of fs.readdirSync(root)) {
  if (!/^app-[1-5]\.[0-9a-f]{10}\.js$/.test(f)) continue;
  if (html().indexOf('"' + f + '"') >= 0) continue;
  const tracked = execFileSync('git', ['ls-files', '--', f], { cwd: root, encoding: 'utf8' }).trim();
  if (!tracked) { fs.unlinkSync(path.join(root, f)); console.log('prep: swept the stray bundle ' + f); }
}

// ---- launching.md: how a claim ref must be written (round 14035 learned it the hard way)
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'launching.md');
  const have = fs.readFileSync(notePath, 'utf8');
  const T2 = '## Round 14035 (queue): a claim ref pushed by hand names no lane';
  if (have.indexOf(T2) < 0) {
    const NOTE2 = '\n' + T2 + '\n\n' +
'A claim pushed as `git push origin HEAD:refs/claims/<number>` is a ref whose message is somebody else\'s commit subject, and\n' +
'land.py reads the lane out of that message: it reported "number 14035 is claimed by a lane that did not name itself just now"\n' +
'and refused the round. The message has to read "number N claimed <stamp> by <lane> - <why>", which is what `land.py --claim N\n' +
'--lane <lane>` writes (and what `--number` writes when it takes a number). After a bad claim, run the --claim form again: it\n' +
'reports "queue already holds the claim" and leaves the number alone when the lane already matches.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE2);
    console.log('prep: appended the claim note to docs/lane-notes/launching.md');
  }
  const idx2 = path.join(root, 'docs', 'lane-notes.md');
  let t3 = fs.readFileSync(idx2, 'utf8');
  const sections2 = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m2 = t3.match(/\| \[launching\.md\]\(lane-notes\/launching\.md\) \| (\d+) \|/);
  if (!m2) throw new Error('the launching row was not found in the lane-notes index');
  if (Number(m2[1]) !== sections2) { t3 = t3.replace(m2[0], '| [launching.md](lane-notes/launching.md) | ' + sections2 + ' |'); fs.writeFileSync(idx2, t3); console.log('prep: the launching row now says ' + sections2); }
  let t4 = fs.readFileSync(idx2, 'utf8');
  const rows2 = t4.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum2 = rows2.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm2 = t4.match(/The rows above sum to (\d+) sections/);
  if (!tm2) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm2[1]) !== sum2) { t4 = t4.replace(tm2[0], 'The rows above sum to ' + sum2 + ' sections'); fs.writeFileSync(idx2, t4); console.log('prep: the index total now says ' + sum2); }
}

const NOTE_TITLE = '## Round 14035 - a list the browser would not open says so, and a Clear with nothing to clear answers';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'library.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'With the browser refusing storage (private mode, site data blocked), every list in the library drew its own empty line -\n' +
'"Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here." - over a store the app was never\n' +
'allowed to open. Measured on the real page: `window.__vpReadBlocked13974` was true, the storage card already said "Could not\n' +
'read this device\'s storage - the browser is blocking it.", and the library said nothing of the kind.\n\n' +
'`fillList` now asks the store at paint time and, when the read is refused, says the storage card\'s sentence instead of the\n' +
'list\'s empty one. With storage working every list keeps exactly the line it had.\n\n' +
'The row Clear (#clearQueueBtn) also saved the empty queue and said nothing when there was nothing to clear; it now answers\n' +
'"The queue is already empty.", the words the Clear queue chip already uses.\n\n' +
'A note on the probe that found this: an earlier sweep clicked sixty queue chips in one boot and read every answer after the\n' +
'first as silence. The toast queue holds one note at a time, so the sweep measured its own clicks. One chip per boot is the\n' +
'measurement; two of the "dead chips" it reported answer perfectly well.\n\n' +
'Guard: `tests/round14035-a-list-that-could-not-be-read-says-so.browser.cjs`.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/library.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[library\.md\]\(lane-notes\/library\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the library row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], '| [library.md](lane-notes/library.md) | ' + sections + ' |'); fs.writeFileSync(idx, t); console.log('prep: the library row now says ' + sections); }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) { t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections'); fs.writeFileSync(idx, t2); console.log('prep: the index total now says ' + sum); }
}

{
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const basePkg = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' }));
  const step = (v) => { const p = v.split('.').map(Number); return p[1] + 1 > 9 ? (p[0] + 1) + '.0.0' : p[0] + '.' + (p[1] + 1) + '.0'; };
  const already = pkg.version !== basePkg.version && pkg.version === step(basePkg.version);
  if (!already) {
    const bumped = step(basePkg.version);
    fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace('"version": "' + pkg.version + '"', '"version": "' + bumped + '"'));
    console.log('prep: package.json version ' + pkg.version + ' -> ' + bumped);
  }
}

const new1 = namedIn(html(), B1, 'app-1 bundle');
const FILES = ['index.html', new1, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/library.md', 'docs/lane-notes/launching.md', 'scripts/prep-14035.cjs',
  'tests/round14035-a-list-that-could-not-be-read-says-so.browser.cjs',
  'tests/round14035-clear-an-empty-queue-says-so.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14035.py', head].concat(FILES).concat([before1]), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + before1);
console.log('patch scripts/patch-14035.py');
