// Round 12926 (worker 14): the offline shelf's empty state.
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-shelf-empty.cjs, with nothing saved: the card is
// 654px tall at 1000px and 955px at 390px, and it is made of the intro, the pick button, the sentence "No offline files yet. Choose
// files you own from this device." at 14px, then three panels that exist only to act on files - Offline file bundle (export
// disabled), Offline session builder (216px on desktop, 400px on the phone, with nothing to choose from) and Saved offline sessions
// (0/20) - and only then the rows region, at zero height, with the warning under it. The sentence that explains the empty shelf sits
// 388px (desktop) and 618px (phone) above the place a saved file would appear, and the card tells a person about three features
// they cannot use. With one file through the picker the same card is 921px and 1314px and every panel is earning its space, so the
// panels are not the problem: their being shown with nothing to act on is.
//
// The repair keeps every word: the same sentence, from the same TR_MSG key, now renders inside the rows region where the files would
// be, and the three file-dependent panels are not shown until there is a file. Nothing is rewritten in any language.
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

if (s.indexOf('hasRows12528') >= 0 && s.indexOf('offline-empty12528') >= 0) {
  console.log('prep: the shelf already renders its empty state in the rows region');
} else {
  // 1. The count line: it carried the empty sentence above the panels. With nothing saved it is hidden and the sentence moves into
  //    the rows region; with files it is the count line it always was.
  const anchor = '$("offlineCount432").textContent=rows.length?';
  if (s.split(anchor).length - 1 !== 1) throw new Error('the count line was not found exactly once');
  const a = s.indexOf(anchor);
  const lineStart = s.lastIndexOf('\n', a) + 1;
  const lineEnd = s.indexOf('\n', a);
  const oldLine = s.slice(lineStart, lineEnd);
  const SENT = ':T("No offline files yet. Choose files you own from this device.");';
  if (oldLine.indexOf(SENT) < 0) throw new Error('the count line does not carry the empty sentence');
  const countLine = oldLine.replace(anchor, '$("offlineCount432").textContent=hasRows12528?').replace(SENT, ':"";');
  const newBlock = [
    '      // Round 12926 (worker 14): with nothing saved this card still showed the bundle export, the session builder and the',
    '      // saved-sessions panel - three panels that exist to act on files - while the sentence explaining the empty shelf sat above',
    '      // them, 388px on the desktop page and 618px on the phone away from the region where a saved file would appear. The empty',
    '      // shelf now says what it is where the files would be, and the panels that need files wait until there are files. The words',
    '      // are the app\'s own, from the same key, in every language.',
    '      var hasRows12528 = rows.length > 0;',
    '      $("offlineCount432").hidden = !hasRows12528;',
    countLine,
    '      if (bundleBox437) bundleBox437.hidden = !hasRows12528;',
    '      if (sessionCard) sessionCard.hidden = !hasRows12528;',
    '      if (savedCard435) savedCard435.hidden = !hasRows12528;',
  ].join('\n');
  s = s.slice(0, lineStart) + newBlock + s.slice(lineEnd);

  // 2. The empty state itself, inside the rows region and carrying role="status" so the sentence is still announced when the last
  //    copy goes, which is what the count line did before it was hidden.
  const LIST = "list.textContent='';rows.forEach(function(row){";
  if (s.split(LIST).length - 1 !== 1) throw new Error('the rows render was not found exactly once');
  const emptyRender = "list.textContent='';\n" +
'      if (!hasRows12528) {\n' +
'        var empty12528 = document.createElement("p");\n' +
'        empty12528.className = "offline-empty12528";\n' +
'        empty12528.setAttribute("role", "status");\n' +
'        empty12528.textContent = T("No offline files yet. Choose files you own from this device.");\n' +
'        list.appendChild(empty12528);\n' +
'      }\n' +
'      rows.forEach(function(row){';
  s = s.replace(LIST, emptyRender);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the empty shelf says what it is where the files would be, and the file panels wait for a file');
}

// The stylesheet half: the empty block is a panel of its own, dashed because there is nothing behind it yet, centred, and quieter
// than a row would be.
const CSS_ID = 'round12926-offline-empty';
const CSS = '<style id="' + CSS_ID + '">\n' +
'/* Round 12926 (worker 14): the empty state of the offline shelf. Measured with nothing saved: 654px of card at 1000px and 955px\n' +
'   at 390px, with the sentence that explains the empty shelf sitting above three panels that exist to act on files and 388px (desktop)\n' +
'   and 618px (phone) above the region where a saved file would appear. The sentence now renders here, where the files would be: a\n' +
'   dashed panel, centred and quieter than a row, so an empty shelf reads as an empty space waiting for files rather than as a feature\n' +
'   with nothing in it. */\n' +
'#offlineShelf432 .offline-empty12528{\n' +
'  margin:10px 0 0;padding:22px 18px;border:1px dashed var(--hairline);border-radius:16px;background:var(--soft);\n' +
'  color:var(--ink2);text-align:center;line-height:1.5;\n' +
'}\n' +
'</style>\n';
let html = fs.readFileSync(cwd + '/index.html', 'utf8');
if (html.indexOf('id="' + CSS_ID + '"') >= 0) {
  console.log('prep: the empty-state stylesheet is already there');
} else {
  if (html.split('</head>').length - 1 !== 1) throw new Error('index.html has more than one </head>');
  html = html.replace('</head>', CSS + '</head>');
  fs.writeFileSync(cwd + '/index.html', html);
  console.log('prep: the empty-state stylesheet is in index.html');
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

// The picture the round is decided by: the empty shelf as a person meets it.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/shelf-empty-after-phone.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-empty-shelf-says-what-it-is.png';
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
