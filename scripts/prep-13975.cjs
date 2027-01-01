// Round 13975 (queue lane): a row whose link could not be opened can check the link again, and becomes its items when it opens.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/recheck';
const root = path.resolve(process.argv[2] || '.');
const B1 = /app-1\.[0-9a-f]{10}\.js/, B2 = /app-2\.[0-9a-f]{10}\.js/;
const namedIn = (text, re, what) => { const m = text.match(re); if (!m) throw new Error('index.html names no ' + what); return m[0]; };
const html = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13975.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, 'tests', 'round13975-a-row-can-check-its-link-again-and-become-its-items.browser.cjs'));

const headHtml = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
const before1 = namedIn(headHtml, B1, 'app-1 bundle');
const before2 = namedIn(headHtml, B2, 'app-2 bundle');
const tree1 = namedIn(html(), B1, 'app-1 bundle');
const tree2 = namedIn(html(), B2, 'app-2 bundle');

// A retry inside land.py re-applies this prep on a moved base, and the previous attempt's renamed bundles are untracked,
// so a reset leaves them behind. Anything that looks like a bundle and is not the one the page names is swept here.
{
  for (const f of fs.readdirSync(root)) {
    if (!/^app-[1-5]\.[0-9a-f]{10}\.js$/.test(f)) continue;
    if (html().indexOf('"' + f + '"') >= 0) continue;
    const tracked = execFileSync('git', ['ls-files', '--', f], { cwd: root, encoding: 'utf8' }).trim();
    if (!tracked) { fs.unlinkSync(path.join(root, f)); console.log('prep: swept the stray bundle ' + f); }
  }
}

const p2 = path.join(root, tree2);
let s2 = fs.readFileSync(p2, 'utf8');
const MARK = 'function checkAgain13975(it) {';

const OLD_CHIP =
'      if (it.itemsUnknown13968) {\n' +
'        // Round 13968 (queue lane): a pasted link the app could not open is still queued, and this says the app never got to\n' +
'        // look inside it - otherwise a link that holds twelve items reads exactly like a link that holds one.\n' +
'        var unk13968 = document.createElement("span"); unk13968.className = "st";\n' +
'        unk13968.textContent = T("items could not be checked"); right.appendChild(unk13968);\n' +
'      }\n';
const NEW_CHIP =
OLD_CHIP +
'      if (it.itemsUnknown13968) {\n' +
'        // Round 13975 (queue lane): that row had no way back. The only route to the items was to paste the link again, so the\n' +
'        // row offers to open it once more, and says it is looking while it looks.\n' +
'        if (it.checking13975) {\n' +
'          var looking13975 = document.createElement("span"); looking13975.className = "st";\n' +
'          looking13975.textContent = T("Checking the link again…"); right.appendChild(looking13975);\n' +
'        } else {\n' +
'          var chk13975 = document.createElement("button"); chk13975.className = "chip"; chk13975.type = "button";\n' +
'          chk13975.setAttribute("data-qkind", "check"); chk13975.textContent = T("Check again");\n' +
'          chk13975.setAttribute("aria-label", T("Open this link again and look for its items"));\n' +
'          chk13975.addEventListener("click", function () { checkAgain13975(it); });\n' +
'          right.appendChild(chk13975);\n' +
'        }\n' +
'      }\n';
const FN_ANCHOR = '  function qAdd(body, title, deferPaint) {';
const FN_NEW =
'  // Round 13975 (queue lane): a pasted link the app could not open sat in the queue with "items could not be checked" and no\n' +
'  // way back - the only route to its items was to paste the link again. The row opens it once more here: if it opens, the row\n' +
'  // becomes its items, each with the index the server lists it under, in the same place in the queue; if it does not, the row\n' +
'  // keeps saying its items are unchecked.\n' +
'  function checkAgain13975(it) {\n' +
'    if (!it || it.checking13975) return;\n' +
'    it.checking13975 = true; qRender();\n' +
'    runTask({ type: "info", url: it.body.url }, null, null).then(function (s) {\n' +
'      it.checking13975 = false;\n' +
'      var r = (s && s.result) || {}, items = (r.items || []).slice(0, 20);\n' +
'      if (items.length > 1) {\n' +
'        var at13975 = Q.indexOf(it);\n' +
'        if (at13975 < 0) { qRender(); return; }\n' +
'        // The row keeps the download it already started, and that download is this link\'s first item - so the index is\n' +
'        // written on it rather than left to the server\'s default. The rest of the items join it, in order, after it.\n' +
'        it.body.item = 0; it.title = (items[0] && items[0].title) || it.title || r.title || ""; it.itemsUnknown13968 = false;\n' +
'        var made13975 = [], leftOut13975 = 0;\n' +
'        items.slice(1).forEach(function (x, k) {\n' +
'          var i = k + 1;\n' +
'          if (Q.length + made13975.length >= 20) { leftOut13975++; return; }\n' +
'          var b13975 = { type: "download", url: it.body.url, kind: it.body.kind, item: i };\n' +
'          ["quality", "codec", "format", "mux", "name", "tags", "from", "to"].forEach(function (k) {\n' +
'            if (it.body[k] !== undefined) b13975[k] = it.body[k];\n' +
'          });\n' +
'          made13975.push({ id: ++qSeq, body: b13975, title: (x && x.title) || r.title || "", status: "waiting", progress: 0 });\n' +
'        });\n' +
'        Q.splice.apply(Q, [at13975 + 1, 0].concat(made13975));\n' +
'        if (leftOut13975) showErr(T("The queue is full (20 items). Remove an item to make room."));\n' +
'        else toast(T("This link holds {n} items - each one is in the queue now.").replace("{n}", String(items.length)));\n' +
'        qRender(); qNext();\n' +
'      } else {\n' +
'        it.title = r.title || it.title; it.itemsUnknown13968 = false;\n' +
'        toast(T("This link holds one item."));\n' +
'        qRender();\n' +
'      }\n' +
'    }).catch(function () {\n' +
'      it.checking13975 = false;\n' +
'      toast(T("The link could not be opened again. Its items are still unchecked."));\n' +
'      qRender();\n' +
'    });\n' +
'  }\n' +
FN_ANCHOR;

const p1 = path.join(root, tree1);
let s1 = fs.readFileSync(p1, 'utf8');
const DICT_ANCHOR = '   "items could not be checked": ["आइटम जाँचे नहीं जा सके.", "આઇટમ તપાસી શકાઈ નથી."],\n';
const DICT_ROWS =
'   "Check again": ["फिर से जाँचें", "ફરી તપાસો"],\n' +
'   "Open this link again and look for its items": ["यह लिंक फिर से खोलें और इसके आइटम देखें", "આ લિંક ફરી ખોલો અને તેના આઇટમ જુઓ"],\n' +
'   "Checking the link again…": ["लिंक फिर से जाँचा जा रहा है…", "લિંક ફરી તપાસાઈ રહી છે…"],\n' +
'   "This link holds {n} items - each one is in the queue now.": ["इस लिंक में {n} आइटम हैं - अब हर एक कतार में है.", "આ લિંકમાં {n} આઇટમ છે - હવે દરેક કતારમાં છે."],\n' +
'   "This link holds one item.": ["इस लिंक में एक ही आइटम है.", "આ લિંકમાં એક જ આઇટમ છે."],\n' +
'   "The link could not be opened again. Its items are still unchecked.": ["लिंक फिर से नहीं खुल सका. इसके आइटम अब भी जाँचे नहीं गए.", "લિંક ફરી ખૂલી શકી નથી. તેના આઇટમ હજી તપાસાયા નથી."],\n';

if (s2.indexOf(MARK) >= 0) {
  console.log('prep: a row can already check its link again');
} else {
  if (s2.indexOf(OLD_CHIP) < 0) throw new Error('the items-unchecked chip was not found in app-2');
  if (s2.indexOf(FN_ANCHOR) < 0) throw new Error('qAdd was not found in app-2');
  if (s1.indexOf(DICT_ANCHOR) < 0) throw new Error('the dictionary anchor was not found in app-1');
  s2 = s2.replace(OLD_CHIP, NEW_CHIP).replace(FN_ANCHOR, FN_NEW);
  s1 = s1.replace(DICT_ANCHOR, DICT_ANCHOR + DICT_ROWS);
  fs.writeFileSync(p2, s2); fs.writeFileSync(p1, s1);
  execFileSync('node', ['--check', p2], { cwd: root, stdio: 'inherit' });
  execFileSync('node', ['--check', p1], { cwd: root, stdio: 'inherit' });
  console.log('prep: a row can check its link again and becomes its items');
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
  for (const [, newName] of Object.entries(renamed)) if (now.indexOf('"' + newName + '"') < 0) throw new Error('index.html does not name ' + newName);
}

const NOTE_TITLE = '## Round 13975 - a row whose link could not be opened can check it again, and becomes its items';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'downloader.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Round 13968 gave an unopened pasted link a row that says "items could not be checked". Measured after it landed: that row had\n' +
'no control at all - the only route to the items was to paste the link again - and the app never re-opened the link.\n\n' +
'The row now offers "Check again". It opens the link once more, says it is looking while it looks, and when the link opens it\n' +
'becomes its items in the same place in the queue: one row each, titled, and carrying the index the server lists the item\n' +
'under (0..n), so nothing is duplicated and nothing is skipped. A link that opens as a single item fills its own title and\n' +
'stops being marked. A link that still will not open keeps its mark and says so again.\n\n' +
'The queue cap still holds: items that do not fit are named with the queue\'s own full sentence rather than dropped.\n\n' +
'Guard: `tests/round13975-a-row-can-check-its-link-again-and-become-its-items.browser.cjs` fails the first lookup, succeeds\n' +
'the second, and holds five rows with indexes 0..4.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/downloader.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[downloader\.md\]\(lane-notes\/downloader\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the downloader row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], '| [downloader.md](lane-notes/downloader.md) | ' + sections + ' |'); fs.writeFileSync(idx, t); console.log('prep: the downloader row now says ' + sections); }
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

const new1 = namedIn(html(), B1, 'app-1 bundle'), new2 = namedIn(html(), B2, 'app-2 bundle');
const FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/downloader.md', 'scripts/prep-13975.cjs',
  'tests/round13975-a-row-can-check-its-link-again-and-become-its-items.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13975.py', head].concat(FILES).concat([before1, before2]), { cwd: root, stdio: 'exec' in {} ? 'inherit' : 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + before1 + ' ' + before2);
console.log('patch scripts/patch-13975.py');
