// Round 13928 (queue lane): Queue all on Continue watching names which reason kept a video out. Idempotent, base bundle from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/contwhy';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13928.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13928-continue-queue-all-names-which-reason-kept-a-video-out.browser.cjs'));

const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();
const before = baseBundle || treeBundle;
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

const WHY = '  function contQueueWhy12537(queued, full) {';
const OLD_A = '  var contQueueBtn = $("contQueueBtn");';
const NEW_A = '  // Round 13928 (queue lane): the Queue all chip answered every refusal with one sentence naming two causes joined by an\n' +
'  // "or" - "they are all queued (or the queue is full)" - so a queue holding 1 of 50 videos was told it might be full, and a\n' +
'  // full queue was told the videos were already in it. The chip counts both reasons and names the true one, or both with their\n' +
'  // counts, in the queue\'s own words.\n' +
'  function contQueueWhy12537(queued, full) {\n' +
'    if (!full) return T("Already in the queue - nothing new was added.");\n' +
'    if (!queued) return queueLeftOut9414(full);\n' +
'    return T("{a} already in the queue, {b} left out - the queue holds " + QUEUE_CAP + " videos.").replace("{a}", queued).replace("{b}", full);\n' +
'  }\n' +
OLD_A;

const OLD_ROW_KEY = '    "No continue watching videos to add - they are all queued (or the queue is full).": [';
const NEW_ROW = '    "{a} already in the queue, {b} left out - the queue holds 50 videos.": ["{a} पहले से कतार में, {b} छोड़े गए - कतार में 50 वीडियो ही रहते हैं.", "{a} પહેલેથી કતારમાં, {b} બાકી રહ્યા - કતારમાં 50 વીડિયો જ રહે છે."],\n';
const OLD_B = '      window.toastFail9064(T(anyEligible12534 ? "No continue watching videos to add - they are all queued (or the queue is full)." : "Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here."));';
const NEW_B = '      if (!anyEligible12534) { window.toastFail9064(T("Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here.")); return; }\n' +
'      var queued12537 = 0;\n' +
'      contVisible().forEach(function (h) { if (continueEligible266(h) && findIn(lib.queue, h.id) >= 0) queued12537++; });\n' +
'      window.toastFail9064(contQueueWhy12537(queued12537, full7404));';

if (s.indexOf(WHY) >= 0) {
  console.log('prep: Queue all already names which reason kept a video out');
} else {
  for (const [old, label] of [[OLD_A, 'the Queue all chip anchor'], [OLD_B, 'the refusal branch']]) {
    if (s.indexOf(old) < 0) throw new Error(label + ' was not found');
  }
  {
    const lines = s.split('\n');
    const at = lines.findIndex(function (l) { return l.indexOf(OLD_ROW_KEY) === 0; });
    if (at < 0) throw new Error('the two-cause row was not found');
    lines[at] = NEW_ROW.replace(/\n$/, '');
    s = lines.join('\n');
  }
  s = s.replace(OLD_A, NEW_A).replace(OLD_B, NEW_B);
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: Queue all names which reason kept a video out');
}

// The round 12534 guard pinned the two-cause wording for the "row already queued" case; the sentence that says so is now
// the queue's own "Already in the queue - nothing new was added.", so the guard asserts that sentence by name instead.
{
  const g = path.join(root, 'tests', 'round12534-queue-all-on-an-empty-continue-card-says-why.browser.cjs');
  let t = fs.readFileSync(g, 'utf8');
  const oldA = "  assert.ok(/all queued|queue is full/.test(queuedMsg),";
  const newA = "  assert.ok(/Already in the queue - nothing new was added\\./.test(queuedMsg),";
  if (t.indexOf(oldA) >= 0) {
    t = t.replace(oldA, newA);
    fs.writeFileSync(g, t);
    console.log('prep: round 12534 guard asserts the queued sentence by name');
  } else if (t.indexOf(newA) < 0) {
    throw new Error('the round 12534 guard has no queued-sentence assertion to point at');
  }
}

const want = 'app-1.' + crypto.createHash('sha1').update(fs.readFileSync(file, 'utf8')).digest('hex').slice(0, 10) + '.js';
if (want === treeBundle) {
  console.log('prep: the bundle name did not move, so this is a re-apply');
} else {
  fs.writeFileSync(path.join(root, want), fs.readFileSync(file, 'utf8'));
  fs.unlinkSync(file);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  if (html.indexOf('"' + treeBundle + '"') < 0) throw new Error('index.html does not point at ' + treeBundle);
  fs.writeFileSync(path.join(root, 'index.html'), html.replace('"' + treeBundle + '"', '"' + want + '"'));
  const manPath = path.join(root, 'scripts', 'bundles.manifest');
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    if (parts[0] === treeBundle) return want + ' ' + want.split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
  if (named() !== want) throw new Error('index.html names ' + named() + ' but the rename produced ' + want);
  console.log('prep: renamed ' + treeBundle + ' -> ' + want);
}

const NOTE_TITLE = '## Round 13928 - Queue all on Continue watching names which reason kept a video out';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The Continue watching card\'s Queue all chip skips rows that are already queued and stops at the 50-video cap, which is two\n' +
'different reasons and two different sizes of loss. When it added nothing it answered both with one sentence - "No continue\n' +
'watching videos to add - they are all queued (or the queue is full)." - so a queue holding 1 of 50 videos was told it might\n' +
'be full, and a full queue was told the videos were already in it. Round 12534 had already taken the empty-card case out of\n' +
'that sentence; the two live reasons were still joined by an "or".\n\n' +
'Measured before, on the built page: one half-watched video already in a queue of 1, and the same video missing from a queue\n' +
'of 50. Both said the same two-cause sentence, and neither named the cause that was true.\n\n' +
'Now the chip counts both reasons - the eligible rows it found already queued, and the eligible rows the cap kept out - and\n' +
'says the true one, or both with their counts, in the queue\'s own words: "Already in the queue - nothing new was added."\n' +
'when the queue has room, "1 left out - the queue holds 50 videos." when the cap is the reason, and "1 already in the queue,\n' +
'1 left out - the queue holds 50 videos." when both are. The dead two-cause row is gone from the string table so it cannot\n' +
'be reused.\n\n' +
'Guard: `tests/round13928-continue-queue-all-names-which-reason-kept-a-video-out.browser.cjs` drives the real chip in all\n' +
'three states and refuses any answer that names a reason that is not true there, or that leaves one of the two counts out.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/queue.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) {
    t = t.replace(m[0], '| [queue.md](lane-notes/queue.md) | ' + sections + ' |');
    fs.writeFileSync(idx, t);
    console.log('prep: the queue row now says ' + sections);
  }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) {
    t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections');
    fs.writeFileSync(idx, t2);
    console.log('prep: the index total now says ' + sum);
  }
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

const newBundle = named();
const FILES = ['index.html', newBundle, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-13928.cjs',
  'tests/round13928-continue-queue-all-names-which-reason-kept-a-video-out.browser.cjs',
  'tests/round12534-queue-all-on-an-empty-continue-card-says-why.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13928.py', head].concat(FILES).concat([before]), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13928.py');
