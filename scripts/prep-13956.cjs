// Round 13956 (queue lane): the downloader's own queue expands a link's items, and a queued row says it is waiting in line.
// Touches two bundles: app-1 carries the dictionary rows, app-2 the card. Idempotent; base bundles from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/dlit';
const root = path.resolve(process.argv[2] || '.');
const B1 = /app-1\.[0-9a-f]{10}\.js/, B2 = /app-2\.[0-9a-f]{10}\.js/;
const namedIn = (text, re, what) => { const m = text.match(re); if (!m) throw new Error('index.html names no ' + what); return m[0]; };
const html = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13956.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, 'tests', 'round13956-the-download-queue-takes-every-item-and-says-it-is-waiting.browser.cjs'));

const headHtml = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
const before1 = namedIn(headHtml, B1, 'app-1 bundle');
const before2 = namedIn(headHtml, B2, 'app-2 bundle');
const tree1 = namedIn(html(), B1, 'app-1 bundle');
const tree2 = namedIn(html(), B2, 'app-2 bundle');

// ---- app-2: the card
const p2 = path.join(root, tree2);
let s2 = fs.readFileSync(p2, 'utf8');
const MARK = 'function queueAllItems13956() {';

const OLD_SIG = 'function runTask(body, onProg, onWake, onPost) {';
const NEW_SIG = 'function runTask(body, onProg, onWake, onPost, onWait) {';
const OLD_PROG = '            if (onProg) onProg(s.progress || 0);\n';
const NEW_PROG =
'            // Round 13956 (queue lane): the server takes a fourth download into a line instead of refusing it, and says how\n' +
'            // many are queued ahead. The row has to say that, or a waiting download reads as a stalled one - and a queued task\n' +
'            // reports progress 0, which would paint "Downloading 0%" straight over the line.\n' +
'            if (s.status === "queued") { if (onWait) onWait(typeof s.ahead === "number" ? s.ahead : 0); }\n' +
'            else if (onProg) onProg(s.progress || 0);\n';
const OLD_QNEXT = ', function () { it.started8878 = Date.now(); it.saveOk8878 = 0; }).then(function (s) {';
const NEW_QNEXT =
', function () { it.started8878 = Date.now(); it.saveOk8878 = 0; }, function (ahead) {\n' +
'      // Round 13956 (queue lane): the row says it is in the server\'s line, and how many downloads are ahead of it.\n' +
'      if (it._st && it._st.isConnected && it.status === "running") it._st.textContent = ahead > 0\n' +
'        ? T("Waiting for a free slot: {n} ahead.").replace("{n}", String(ahead)) : T("Waiting for a free slot.");\n' +
'    }).then(function (s) {';
const OLD_PAINT_END = '      itemsRow.appendChild(b);\n    });\n  }\n  function pickItem(k) {';
const NEW_PAINT_END =
'      itemsRow.appendChild(b);\n    });\n' +
'    // Round 13956 (queue lane): the item row could only ever queue the one item on screen, so a link holding twelve items\n' +
'    // was twelve pick-and-download rounds. The last chip queues every item into the download queue, inside the server\'s\n' +
'    // twenty-item limit, and says how many it took.\n' +
'    var qAll13956 = document.createElement("button"); qAll13956.type = "button"; qAll13956.className = "chip";\n' +
'    qAll13956.setAttribute("data-qall", "1");\n' +
'    qAll13956.textContent = T("Queue all {n}").replace("{n}", String(list.length));\n' +
'    qAll13956.setAttribute("aria-label", T("Add every item in this link to the download queue"));\n' +
'    itemsRow.appendChild(qAll13956);\n  }\n' +
'  function queueAllItems13956() {\n' +
'    if (!info || busy) return;\n' +
'    var list = (info.items || []).slice(0, 20);\n' +
'    if (list.length < 2) return;\n' +
'    showErr("");\n' +
'    var opt = fmtSel.options[fmtSel.selectedIndex], added = 0;\n' +
'    list.forEach(function (it, i) {\n' +
'      var body = { type: "download", url: info.url, kind: "video", item: i };\n' +
'      if (opt.value !== "best") { body.format = opt.value; if (opt.dataset.mux === "1") body.mux = true; }\n' +
'      capWish13943(body); nameWish13204(body); if (dlTags13234) body.tags = true;\n' +
'      if (qAdd(body, (it && it.title) || "", true)) added++;\n' +
'    });\n' +
'    if (added) { toast(T("Queued {n} items from this link.").replace("{n}", String(added))); if (!qNext()) qRender(); warm(); }\n' +
'  }\n' +
'  function pickItem(k) {';
const OLD_CLICK = '      var b = ev.target && ev.target.closest ? ev.target.closest("button[data-item]") : null;\n      if (!b || busy || !info) return;';
const NEW_CLICK =
'      var qAll13956 = ev.target && ev.target.closest ? ev.target.closest("button[data-qall]") : null;\n' +
'      if (qAll13956) { queueAllItems13956(); return; }\n' +
OLD_CLICK;

// ---- app-1: the dictionary rows
const p1 = path.join(root, tree1);
let s1 = fs.readFileSync(p1, 'utf8');
const DICT_ANCHOR = '   "Item {n} of {total}": ["{total} में से आइटम {n}", "{total} માંથી આઇટમ {n}"],\n';
const DICT_ROWS =
'   "Queue all {n}": ["सभी {n} कतार में", "બધા {n} કતારમાં"],\n' +
'   "Add every item in this link to the download queue": ["इस लिंक का हर आइटम डाउनलोड कतार में डालें", "આ લિંકનું દરેક આઇટમ ડાઉનલોડ કતારમાં નાખો"],\n' +
'   "Queued {n} items from this link.": ["इस लिंक से {n} आइटम कतार में डाले.", "આ લિંકમાંથી {n} આઇટમ કતારમાં નાખ્યા."],\n' +
'   "Waiting for a free slot: {n} ahead.": ["सर्वर खाली होने का इंतज़ार - {n} आगे.", "સર્વર ખાલી થવાની રાહ - {n} આગળ."],\n' +
'   "Waiting for a free slot.": ["सर्वर खाली होने का इंतज़ार.", "સર્વર ખાલી થવાની રાહ."],\n';

if (s2.indexOf(MARK) >= 0) {
  console.log('prep: the download queue already takes every item and says it is waiting');
} else {
  for (const [old, label] of [[OLD_SIG, 'runTask'], [OLD_PROG, 'the progress line'], [OLD_QNEXT, 'the queue row start'],
                              [OLD_PAINT_END, 'the item row'], [OLD_CLICK, 'the item click']]) {
    if (s2.indexOf(old) < 0) throw new Error(label + ' was not found in app-2');
  }
  s2 = s2.replace(OLD_SIG, NEW_SIG).replace(OLD_PROG, NEW_PROG).replace(OLD_QNEXT, NEW_QNEXT)
         .replace(OLD_PAINT_END, NEW_PAINT_END).replace(OLD_CLICK, NEW_CLICK);
  if (s1.indexOf(DICT_ANCHOR) < 0) throw new Error('the item row anchor was not found in app-1');
  s1 = s1.replace(DICT_ANCHOR, DICT_ANCHOR + DICT_ROWS);
  fs.writeFileSync(p2, s2);
  fs.writeFileSync(p1, s1);
  execFileSync('node', ['--check', p2], { cwd: root, stdio: 'inherit' });
  execFileSync('node', ['--check', p1], { cwd: root, stdio: 'inherit' });
  console.log('prep: the download queue takes every item and says it is waiting');
}

const renamed = {};
for (const [file, treeName, prefix] of [[p1, tree1, 'app-1'], [p2, tree2, 'app-2']]) {
  const want = prefix + '.' + crypto.createHash('sha1').update(fs.readFileSync(file, 'utf8')).digest('hex').slice(0, 10) + '.js';
  renamed[treeName] = want;
  if (want === treeName) { console.log('prep: ' + treeName + ' did not move'); continue; }
  fs.writeFileSync(path.join(root, want), fs.readFileSync(file, 'utf8'));
  fs.unlinkSync(file);
  console.log('prep: renamed ' + treeName + ' -> ' + want);
}
{
  let h = html();
  for (const [oldName, newName] of Object.entries(renamed)) {
    if (oldName === newName) continue;
    if (h.indexOf('"' + oldName + '"') < 0) throw new Error('index.html does not point at ' + oldName);
    h = h.replace('"' + oldName + '"', '"' + newName + '"');
  }
  fs.writeFileSync(path.join(root, 'index.html'), h);
  const manPath = path.join(root, 'scripts', 'bundles.manifest');
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    if (renamed[parts[0]]) return renamed[parts[0]] + ' ' + renamed[parts[0]].split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
  const now = html();
  for (const [, newName] of Object.entries(renamed)) {
    if (now.indexOf('"' + newName + '"') < 0) throw new Error('index.html does not name ' + newName);
  }
}

const NOTE_TITLE = '## Round 13956 - the download queue takes every item in a link, and a queued row says it is waiting';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'downloader.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'A link that holds several items - an Instagram carousel, a gallery, a post with more than one clip - was one pick per item:\n' +
'the item row could only queue the item on screen, so a twelve-item link was twelve pick-and-download rounds even though the\n' +
'server already reports all of them and takes an item index on the request.\n\n' +
'The row\'s last chip now queues every item into the download queue, inside the server\'s twenty-item limit, and says how many\n' +
'it took. The play queue is untouched: its promises are about video ids, and a download row there would have to be special\n' +
'cased in every one of them.\n\n' +
'The second half is round 13953\'s line on the server. A fourth download now waits instead of being refused, and the row says\n' +
'so - "Waiting for a free slot: 2 ahead." - because a waiting download that reads "Downloading 0%" is the same lie the waking\n' +
'lines were added to stop.\n\n' +
'Guard: `tests/round13956-the-download-queue-takes-every-item-and-says-it-is-waiting.browser.cjs` stubs the server: a link\n' +
'with five items, then a start request whose task answers queued with two ahead.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/downloader.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[downloader\.md\]\(lane-notes\/downloader\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the downloader row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) {
    t = t.replace(m[0], '| [downloader.md](lane-notes/downloader.md) | ' + sections + ' |');
    fs.writeFileSync(idx, t);
    console.log('prep: the downloader row now says ' + sections);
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

const new1 = namedIn(html(), B1, 'app-1 bundle'), new2 = namedIn(html(), B2, 'app-2 bundle');
const FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/downloader.md', 'scripts/prep-13956.cjs',
  'tests/round13956-the-download-queue-takes-every-item-and-says-it-is-waiting.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13956.py', head].concat(FILES).concat([before1, before2]), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + before1 + ' ' + before2);
console.log('patch scripts/patch-13956.py');
