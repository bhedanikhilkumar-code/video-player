// Round 12798 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Every edit is applied
// by pattern and is idempotent, so a second run on an already-prepared tree changes nothing.
//
// The defect: the Session run sheet kept its playlist as a position in the list. It rebuilds its options on every paint
// but restores the previous selection by index, so after another tab saves a playlist and reorders the list, reopening the
// sheet shows and plans whichever playlist now sits at that index. Measured: hindi chosen, the other tab saved the same
// three in the order news, gym, hindi, and reopening the sheet named news and planned news's video Four. Nobody is told
// the wrong thing about the wrong list - the label matches what it plans - but a plan built from a playlist the person
// did not choose is still wrong.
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

const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const A_OLD = "var value=select.value;select.textContent='';var op=document.createElement('option');op.value='queue';op.textContent=T('Queue');select.appendChild(op);playlists.forEach(function(p,i){var o=document.createElement('option');o.value=String(i);o.textContent=p.name;select.appendChild(o);});select.value=value&&Array.from(select.options).some(function(o){return o.value===value;})?value:'queue';var items=select.value==='queue'?lib.queue:(playlists[Number(select.value)]||{items:[]}).items;";
const A_NEW = "var value=select.value;select.textContent='';var op=document.createElement('option');op.value='queue';op.textContent=T('Queue');select.appendChild(op);playlists.forEach(function(p){var o=document.createElement('option');o.value='pl:'+p.name;o.textContent=p.name;select.appendChild(o);});select.value=value&&Array.from(select.options).some(function(o){return o.value===value;})?value:'queue';var items=select.value==='queue'?lib.queue:(playlists.filter(function(p){return 'pl:'+p.name===select.value;})[0]||{items:[]}).items;";
const B_OLD = "select.onchange=paint;start.oninput=paint;";
const B_NEW = "select.onchange=paint;start.oninput=paint;window.__vpSessionSheetPaint=function(){var d=document.getElementById('sessionSheet');if(d&&d.open)paint();};";
const C_OLD = "    if (comparePaint202) comparePaint202();";
const C_NEW = "    if (comparePaint202) comparePaint202();\n    // Round 12798 (playlists lane): the session run sheet kept its playlist as a position in the list, so a reorder from\n    // another tab moved the choice - measured: hindi chosen, the other tab saved the same three in a new order, and\n    // reopening the sheet named news and planned news's video. The choice is the playlist's name now, and the sheet\n    // repaints here, the funnel every playlist write and the other tab's merge already pass.\n    if (window.__vpSessionSheetPaint) window.__vpSessionSheetPaint();";

if (s.indexOf('__vpSessionSheetPaint') >= 0) {
  console.log('prep: the session run sheet already keeps the playlist it names');
} else {
  for (const [o, n, name] of [[A_OLD, A_NEW, 'the sheet options and resolve'], [B_OLD, B_NEW, 'the repaint hook'], [C_OLD, C_NEW, 'the renderPlaylists funnel']]) {
    if (s.split(o).length - 1 !== 1) throw new Error(name + ' was not found exactly once');
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the session run sheet keeps the playlist it names, and repaints from the playlists funnel');
}

const NOTE_TITLE = '## Round 12798 - the session run sheet keeps the playlist it names';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The Session run sheet - the card above the playlist list that plans the queue or a saved playlist from a start time -\n' +
'rebuilt its dropdown on every paint but restored the previous selection by position: the options carried `String(i)` and\n' +
'the kept value was put back if that position still existed. Another tab saving a playlist reorders the list, so the\n' +
'position no longer means the playlist it did.\n\n' +
'Measured on the tip: three playlists - gym (Two), hindi (Three), news (Four). Open the sheet, choose hindi (the sheet\n' +
'plans Three), close it, and another tab saves the same three in the order news, gym, hindi. Reopen the sheet and it\n' +
'names news and plans Four. This is the smaller harm of the family: the label matches what it plans, so nobody is told a\n' +
'false thing about the wrong list - but the plan is built from a playlist the person did not choose.\n\n' +
'The repair keys the option to the playlist\'s name (`pl:` prefix, so a playlist called queue cannot collide with the\n' +
'queue option), resolves the choice by name, and repaints from `renderPlaylists` - the funnel every playlist write and\n' +
'the other tab\'s merge already pass - so the open sheet cannot drift either. The queue option keeps its own value, so a\n' +
'person planning the queue is unaffected. No new T() keys.\n\n' +
'The guard is `tests/round12798-the-session-run-sheet-keeps-the-playlist-it-names.browser.cjs`. It chooses a playlist,\n' +
'lets another tab reorder the list, reopens the sheet, and requires the sheet to name the chosen playlist and plan its\n' +
'video. Red on the base on "the sheet still plans the playlist that was chosen: it names news and plans [Four]", green\n' +
'with the repair.\n';

{
  const notePath = cwd + '/docs/lane-notes/playlists.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/playlists.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/playlists.md'); }
}
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[playlists\.md\]\(lane-notes\/playlists\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the playlists row was not found in the lane-notes index');
  const want = '| [playlists.md](lane-notes/playlists.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    const total = t.match(/^(\d+) sections in all/m);
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for playlists.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1) + ', and the total rose with it');
  } else console.log('prep: the lane-notes index already counts the round\'s section');
}
let newBundle = currentBundle;
{
  const body = fs.readFileSync(file, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === currentBundle) console.log('unchanged: ' + currentBundle + ' already carries the hash of its content');
  else {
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
const namedBundle = bundleName();
if (namedBundle !== newBundle) throw new Error('index.html names ' + namedBundle + ' but the rename produced ' + newBundle);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
  if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
  fs.unlinkSync(f); console.log('prep: removed stray ' + f);
}

const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/playlists.md',
  'scripts/prep-12798.cjs',
  'scripts/land-12798.sh',
  'tests/round12798-the-session-run-sheet-keeps-the-playlist-it-names.browser.cjs',
  'scripts/patch-12798.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12798.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12798.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12798.py');
