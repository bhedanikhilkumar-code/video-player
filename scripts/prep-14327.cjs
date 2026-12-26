// Round 14327 (queue lane): the Clear queue question names the pinned video it is about to take, in the page's language.
// Measured on 2026-12-25: the lock chip says "clean-up chips keep it", the Clear question said only "3 videos will be
// removed.", and the pinned row went anyway - the toast admitted it afterwards. The wipe is deliberate (round 7393), so
// this round changes the question, not the behaviour. Idempotent.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROUND = '14327';
const HERE = '/downloads/w12/pinclear';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round' + ROUND + '-the-clear-question-names-the-pinned-video.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-' + ROUND + '.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

// 1. the question in the bundle, plus its words in Hindi and Gujarati
let oldBundle = '';
let originalBundle = '';
{
  const files = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
  if (files.length !== 1) throw new Error('expected one app-1 bundle, found ' + files.join(', '));
  oldBundle = files[0]; originalBundle = files[0];
  const p = path.join(root, oldBundle);
  let s = fs.readFileSync(p, 'utf8');
  let changed = 0;

  const oldQ = 'if (!await vpConfirm(T("Clear the queue? {n} videos will be removed.").replace("{n}", lib.queue.length), T("Clear"))) return;';
  const newQ = 'var pinAsk7393 = lib.queue.filter(function (x) { return x && x.pin === true; }).length;\n'
    + '    // Round ' + ROUND + ' (queue lane): the lock chip says "clean-up chips keep it", and Clear takes the pinned row anyway - by\n'
    + '    // design (round 7393), with the toast naming it afterwards. The question now names it before the person answers, so\n'
    + '    // the sentence a person reads is true at the moment they decide.\n'
    + '    if (!await vpConfirm(pinAsk7393 ? T(pinAsk7393 === 1 ? "Clear the queue? {n} videos will be removed, including 1 pinned video." : "Clear the queue? {n} videos will be removed, including {m} pinned videos.").replace("{n}", lib.queue.length).replace("{m}", pinAsk7393) : T("Clear the queue? {n} videos will be removed.").replace("{n}", lib.queue.length), T("Clear"))) return;';
  if (s.indexOf('pinAsk7393 ?') < 0) { if (s.indexOf(oldQ) < 0) throw new Error('the queue clear question was not found'); s = s.replace(oldQ, newQ); changed++; }

  const oldL = 'if (!await vpConfirm(T("Clear Watch later? {n} videos will be removed.").replace("{n}", lib.later.length), T("Clear"))) return;';
  const newL = 'var pinAskL7393 = lib.later.filter(function (x) { return x && x.pin === true; }).length;\n'
    + '    if (!await vpConfirm(pinAskL7393 ? T(pinAskL7393 === 1 ? "Clear Watch later? {n} videos will be removed, including 1 pinned video." : "Clear Watch later? {n} videos will be removed, including {m} pinned videos.").replace("{n}", lib.later.length).replace("{m}", pinAskL7393) : T("Clear Watch later? {n} videos will be removed.").replace("{n}", lib.later.length), T("Clear"))) return;';
  if (s.indexOf('pinAskL7393 ?') < 0) { if (s.indexOf(oldL) < 0) throw new Error('the watch later clear question was not found'); s = s.replace(oldL, newL); changed++; }

  const anchor = '    "pinned video was cleared too": ["पिन किया वीडियो भी हट गया", "પિન કરેલો વિડિયો પણ કાઢી નાખ્યો"],';
  const rows = anchor + '\n'
    + '    // Round ' + ROUND + ' (queue lane): the Clear question was English on a Hindi or Gujarati page, and its pinned form is new - both\n'
    + '    // rows carry the words the app already uses for the queue, the count and a pinned video.\n'
    + '    "Clear the queue? {n} videos will be removed.": ["कतार साफ़ करें? {n} वीडियो हट जाएंगे.", "કતાર સાફ કરવી? {n} વિડિયો દૂર થશે."],\n'
    + '    "Clear the queue? {n} videos will be removed, including 1 pinned video.": ["कतार साफ़ करें? {n} वीडियो हट जाएंगे, जिनमें 1 पिन किया वीडियो भी है.", "કતાર સાફ કરવી? {n} વિડિયો દૂર થશે, જેમાં 1 પિન કરેલો વિડિયો પણ છે."],\n'
    + '    "Clear the queue? {n} videos will be removed, including {m} pinned videos.": ["कतार साफ़ करें? {n} वीडियो हट जाएंगे, जिनमें {m} पिन किए वीडियो भी हैं.", "કતાર સાફ કરવી? {n} વિડિયો દૂર થશે, જેમાં {m} પિન કરેલા વિડિયો પણ છે."],\n'
    + '    "Clear Watch later? {n} videos will be removed.": ["Watch later साफ़ करें? {n} वीडियो हट जाएंगे.", "Watch later સાફ કરવું? {n} વિડિયો દૂર થશે."],\n'
    + '    "Clear Watch later? {n} videos will be removed, including 1 pinned video.": ["Watch later साफ़ करें? {n} वीडियो हट जाएंगे, जिनमें 1 पिन किया वीडियो भी है.", "Watch later સાફ કરવું? {n} વિડિયો દૂર થશે, જેમાં 1 પિન કરેલો વિડિયો પણ છે."],\n'
    + '    "Clear Watch later? {n} videos will be removed, including {m} pinned videos.": ["Watch later साफ़ करें? {n} वीडियो हट जाएंगे, जिनमें {m} पिन किए वीडियो भी हैं.", "Watch later સાફ કરવું? {n} વિડિયો દૂર થશે, જેમાં {m} પિન કરેલા વિડિયો પણ છે."],';
  if (s.indexOf('Clear the queue? {n} videos will be removed, including 1 pinned video.') < 0) {
    if (s.indexOf(anchor) < 0) throw new Error('the translation anchor was not found');
    s = s.replace(anchor, rows); changed++;
  }

  if (changed) {
    fs.writeFileSync(p, s);
    const sha = execFileSync('sha1sum', [p], { cwd: root, encoding: 'utf8' }).slice(0, 10);
    const newName = 'app-1.' + sha + '.js';
    if (newName !== oldBundle) {
      fs.renameSync(path.join(root, oldBundle), path.join(root, newName));
      let h = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
      h = h.split(oldBundle).join(newName);
      fs.writeFileSync(path.join(root, 'index.html'), h);
      console.log('prep: ' + oldBundle + ' -> ' + newName + ', index.html relinked');
      oldBundle = newName;
    }
  } else {
    console.log('prep: the bundle already carries the change (' + oldBundle + ')');
  }
  execFileSync('sh', ['scripts/check-bundles.sh', '--write'], { cwd: root, stdio: 'inherit' });
}

// 2. the lane note
const NOTE_TITLE = '## Round ' + ROUND + ' - the Clear queue question names the pinned video';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25 on merged main, with a three-row queue and real clicks. The lock chip\'s own words are "Locked -\n' +
'clean-up chips keep it", and its toast says "Queue B: Locked in the queue - clean-up chips keep it." Clear queue is a\n' +
'clean-up chip, and it asked "Clear the queue? 3 videos will be removed." and then wiped the pinned row too, saying so\n' +
'only in the toast afterwards: "Queue cleared - 3 videos - 1 pinned video was cleared too".\n\n' +
'The wipe is deliberate - round 7393 kept it on purpose, because Clear means clear and Undo restores it, while Drop 30+\n' +
'min, Remove duplicates, Clear watched and Keep next 10 leave a pinned row alone. So the fix is the question, not the\n' +
'behaviour: when the queue holds pinned rows the question now says so before the person answers ("3 videos will be\n' +
'removed, including 1 pinned video"), with the plural form for more than one. Watch later\'s Clear had the same shape and\n' +
'gets the same sentence.\n\n' +
'The question was also English on a Hindi or Gujarati page - there was no row for it at all - so the two questions and\n' +
'their pinned forms carry rows now, in the words the app already uses for the queue, the count and a pinned video.\n\n' +
'Guard: `tests/round' + ROUND + '-the-clear-question-names-the-pinned-video.browser.cjs`. It was red first on the old\n' +
'question ("and it names the pinned video it is about to take" failed with "Clear the queue? 3 videos will be removed."),\n' +
'and it also holds the plain question when nothing is pinned, the cancel path, that confirming still clears the pinned\n' +
'row, that the toast still names it, and that the Hindi page gets a Devanagari question rather than the English one.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the finding to docs/lane-notes/queue.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], m[0].replace('| ' + m[1] + ' |', '| ' + sections + ' |')); fs.writeFileSync(idx, t); console.log('prep: the queue row now says ' + sections); }
}

const FILES = ['index.html', oldBundle, 'package.json', 'scripts/bundles.manifest', GUARD, 'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-' + ROUND + '.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const MKFILES = FILES.concat(originalBundle !== oldBundle ? [originalBundle] : []);
execFileSync('python3', ['scripts/mkpatch.py', '--declarations-only', 'package.json', 'scripts/patch-' + ROUND + '.py', head].concat(MKFILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + (originalBundle !== oldBundle ? originalBundle : ''));
console.log('patch scripts/patch-' + ROUND + '.py');

