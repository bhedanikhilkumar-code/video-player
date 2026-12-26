// Round 13968 (queue lane): a pasted link is opened before it is queued, so a link that holds several items queues all of
// them, each with its own title and item index; a link that cannot be opened says so. Idempotent; base bundles from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/bulk';
const root = path.resolve(process.argv[2] || '.');
const B1 = /app-1\.[0-9a-f]{10}\.js/, B2 = /app-2\.[0-9a-f]{10}\.js/;
const namedIn = (text, re, what) => { const m = text.match(re); if (!m) throw new Error('index.html names no ' + what); return m[0]; };
const html = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13968.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, 'tests', 'round13968-a-pasted-link-is-opened-before-it-is-queued.browser.cjs'));

const headHtml = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
const before1 = namedIn(headHtml, B1, 'app-1 bundle');
const before2 = namedIn(headHtml, B2, 'app-2 bundle');
const tree1 = namedIn(html(), B1, 'app-1 bundle');
const tree2 = namedIn(html(), B2, 'app-2 bundle');

const p2 = path.join(root, tree2);
let s2 = fs.readFileSync(p2, 'utf8');
const MARK = 'function bulkNext13968() {';

const OLD_LOOP =
'    ls.forEach(function (u) { if (isYT(u)) { skipped++; return; } var b536 = { type: "download", url: u, kind: kind }; if (kind === "mp3") { b536.quality = mp3Q536; if (dlCodec !== "mp3") b536.codec = dlCodec; }\n' +
'      // Round 13261 (downloader): a pasted batch carries what the card carries. The bulk loop is the path a person uses with\n' +
'      // twenty links, and it was the one path where the filename pattern and the tags flag did not travel - the settings were\n' +
'      // "set once" for two paths out of three.\n' +
'      nameWish13204(b536); if (dlTags13234) b536.tags = true; if (qAdd(b536, null, true)) added++; });\n';
const NEW_LOOP =
'    // Round 13968 (queue lane): the bulk loop queued a link without opening it, so a link that holds twelve items put its\n' +
'    // first item in the queue and dropped the other eleven without a word - no title, no index, no sentence. Each link is\n' +
'    // opened first now, one at a time so the free server is not handed twenty lookups at once, and every item it holds takes\n' +
'    // its own row with its own title and item index. A link that cannot be opened keeps the old single row, and says on that\n' +
'    // row that the app never got to look inside it.\n' +
'    function bulkBody13968(u, item) {\n' +
'      var b = { type: "download", url: u, kind: kind };\n' +
'      if (item !== null) b.item = item;\n' +
'      if (kind === "mp3") { b.quality = mp3Q536; if (dlCodec !== "mp3") b.codec = dlCodec; }\n' +
'      // Round 13261 (downloader): a pasted batch carries what the card carries - the filename pattern and the tags flag.\n' +
'      nameWish13204(b); if (dlTags13234) b.tags = true;\n' +
'      return b;\n' +
'    }\n' +
'    function bulkDone13968() {\n' +
'      if (!added && skipped) toast(T(skipped === 1 ? "Nothing was added. Skipped 1 YouTube link (not downloadable)." : "Nothing was added. Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped));\n' +
'      else if (skipped && added) toast(T("Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped));\n' +
'      if (!qRun && added) statusEl.textContent = T("Added {n} to the queue.").replace("{n}", added) + (skipped ? " " + T("Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped) : "");\n' +
'      if (added) { if (!qNext()) qRender(); warm(); }\n' +
'    }\n' +
'    function bulkNext13968() {\n' +
'      var u = ls.shift();\n' +
'      if (!u) { bulkDone13968(); return; }\n' +
'      if (isYT(u)) { skipped++; bulkNext13968(); return; }\n' +
'      runTask({ type: "info", url: u }, null, null).then(function (s) {\n' +
'        var r = (s && s.result) || {}, items = (r.items || []).slice(0, 20);\n' +
'        if (items.length > 1) {\n' +
'          items.forEach(function (it, i) { if (qAdd(bulkBody13968(u, i), (it && it.title) || r.title || "", true)) added++; });\n' +
'        } else if (qAdd(bulkBody13968(u, null), r.title || "", true)) added++;\n' +
'        bulkNext13968();\n' +
'      }).catch(function () {\n' +
'        if (qAdd(bulkBody13968(u, null), "", true)) { added++; Q[Q.length - 1].itemsUnknown13968 = true; }\n' +
'        bulkNext13968();\n' +
'      });\n' +
'    }\n' +
'    bulkNext13968();\n';
const OLD_SUMMARY =
'    if (!added && skipped) toast(T(skipped === 1 ? "Nothing was added. Skipped 1 YouTube link (not downloadable)." : "Nothing was added. Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped));\n' +
'    else if (skipped && added) toast(T("Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped));\n' +
'    if (!qRun && added) statusEl.textContent = T("Added {n} to the queue.").replace("{n}", added) + (skipped ? " " + T("Skipped {n} YouTube link(s) (not downloadable).").replace("{n}", skipped) : "");\n' +
'    // Round 8875: queue the whole batch before painting; starting it already paints the running row.\n' +
'    if (added) { if (!qNext()) qRender(); warm(); }\n';
const OLD_ROW_TAIL = '      var right = document.createElement("span"); right.className = "row"; right.style.gap = "8px"; right.appendChild(st);\n';
const NEW_ROW_TAIL = OLD_ROW_TAIL +
'      if (it.itemsUnknown13968) {\n' +
'        // Round 13968 (queue lane): a pasted link the app could not open is still queued, and this says the app never got to\n' +
'        // look inside it - otherwise a link that holds twelve items reads exactly like a link that holds one.\n' +
'        var unk13968 = document.createElement("span"); unk13968.className = "st";\n' +
'        unk13968.textContent = T("items could not be checked"); right.appendChild(unk13968);\n' +
'      }\n';

const p1 = path.join(root, tree1);
let s1 = fs.readFileSync(p1, 'utf8');
const DICT_ANCHOR = '   "Queued {n} items from this link.": ["इस लिंक से {n} आइटम कतार में डाले.", "આ લિંકમાંથી {n} આઇટમ કતારમાં નાખ્યા."],\n';
const DICT_ROWS = '   "items could not be checked": ["आइटम जाँचे नहीं जा सके.", "આઇટમ તપાસી શકાઈ નથી."],\n';

if (s2.indexOf(MARK) >= 0) {
  console.log('prep: a pasted link is already opened before it is queued');
} else {
  for (const [old, label] of [[OLD_LOOP, 'the bulk loop'], [OLD_SUMMARY, 'the batch summary'], [OLD_ROW_TAIL, 'the row tail']]) {
    if (s2.indexOf(old) < 0) throw new Error(label + ' was not found in app-2');
  }
  if (s1.indexOf(DICT_ANCHOR) < 0) throw new Error('the dictionary anchor was not found in app-1');
  s2 = s2.replace(OLD_LOOP, NEW_LOOP).replace(OLD_SUMMARY, '').replace(OLD_ROW_TAIL, NEW_ROW_TAIL);
  s1 = s1.replace(DICT_ANCHOR, DICT_ANCHOR + DICT_ROWS);
  fs.writeFileSync(p2, s2); fs.writeFileSync(p1, s1);
  execFileSync('node', ['--check', p2], { cwd: root, stdio: 'inherit' });
  execFileSync('node', ['--check', p1], { cwd: root, stdio: 'inherit' });
  console.log('prep: a pasted link is opened before it is queued');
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

const NOTE_TITLE = '## Round 13968 - a pasted link is opened before it is queued';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'downloader.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The bulk paste path queued a link without opening it. A link that holds several items therefore put its first item in the\n' +
'queue and dropped the rest without a word - no title, no item index, no sentence - while the single-link path had been able\n' +
'to queue every item since round 13956.\n\n' +
'Measured before, with a five-item link and a single-item link pasted together: two rows, both titled with the host name,\n' +
'no item index, and not one info request to the server. Four items of the first link were gone with nothing said.\n\n' +
'Each pasted link is opened first now, one at a time so twenty pasted links do not become twenty lookups at once, and every\n' +
'item it holds takes its own row with its own title and item index. A single-item link keeps one row, titled with what the\n' +
'page calls it. A link that cannot be opened keeps the old single row and says on that row that its items could not be\n' +
'checked - silence about an unopened link was the defect, so the unopened case has to say so too.\n\n' +
'Guard: `tests/round13968-a-pasted-link-is-opened-before-it-is-queued.browser.cjs` pastes the mixed case and holds six\n' +
'rows: five items with their own titles and item indexes, then the single link, plus a link whose lookup fails and says so.\n';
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
  'docs/lane-notes.md', 'docs/lane-notes/downloader.md', 'scripts/prep-13968.cjs',
  'tests/round13968-a-pasted-link-is-opened-before-it-is-queued.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13968.py', head].concat(FILES).concat([before1, before2]), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + before1 + ' ' + before2);
console.log('patch scripts/patch-13968.py');
