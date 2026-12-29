// Round 12908 (worker 14): the offline banner enters with 400ms of motion and leaves between frames.
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-offline-banner.cjs: the banner is 68px tall at
// 1000px and 110px at 390px, enters with mp-pop 0.4s, and its own computed transition is "all 0s". Sampling its height every frame
// while the connection returned gave distinct heights [68, 0] over 34 frames and [110, 0] over 46, and the link box under it jumped
// 502->416 (86px) and 559->433 (126px) in that same frame - the enter has motion, the exit has none, and the page under it snaps.
//
// The repair drives the leave from the transition itself (height, padding, margin, opacity), so a backgrounded tab that stops
// painting still ends where the transition ends, and a timer from one published constant ends it regardless. Going offline inside
// the leave window cancels the leave and restores the banner, because a flap must end fully shown rather than mid-collapse. A
// browser that asks for reduced motion gets the plain hide. The text is untouched, so no translation moves.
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

const OLD_JS = '  var offlineBanner = $("offlineBanner");\n' +
'  function netState() { if (offlineBanner) offlineBanner.hidden = navigator.onLine !== false; }\n';
const NEW_JS = '  var offlineBanner = $("offlineBanner");\n' +
'  // Round 12908 (worker 14): the banner popped in over 400ms and vanished between frames, so the page under it jumped 86px on\n' +
'  // desktop and 126px on a phone in one frame - an enter with motion and an exit with none. The leave is now driven by the\n' +
'  // transition itself, so a backgrounded tab that stops painting still ends where the transition ends, and this timer ends it\n' +
'  // regardless: the collapse can never outlive the timer or the timer cut the collapse, because both read one constant. Going\n' +
'  // offline cancels a leave in flight, because a flap must end with the banner fully shown, never half-collapsed. A browser that\n' +
'  // asks for reduced motion gets the plain hide rather than 260ms of motion it asked not to have.\n' +
'  var OFFLINE_LEAVE_MS12528 = 260;\n' +
'  window.__vpOfflineLeaveMs12528 = OFFLINE_LEAVE_MS12528;\n' +
'  var offlineLeaveTimer12528 = 0;\n' +
'  function offlineCalm12528() {\n' +
'    try { if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true; } catch (e) {}\n' +
'    var cl12528 = document.documentElement.classList;\n' +
'    return cl12528.contains("calm-motion") || cl12528.contains("low-fx");\n' +
'  }\n' +
'  function offlineSettle12528() {\n' +
'    offlineBanner.classList.remove("vp-offline-leave12528");\n' +
'    offlineBanner.style.height = "";\n' +
'    offlineBanner.style.overflow = "";\n' +
'    offlineBanner.style.opacity = "";\n' +
'  }\n' +
'  function netState() {\n' +
'    if (!offlineBanner) return;\n' +
'    if (offlineLeaveTimer12528) { clearTimeout(offlineLeaveTimer12528); offlineLeaveTimer12528 = 0; }\n' +
'    if (navigator.onLine === false) { offlineSettle12528(); offlineBanner.hidden = false; return; }\n' +
'    if (offlineBanner.hidden) return;\n' +
'    if (offlineCalm12528()) { offlineSettle12528(); offlineBanner.hidden = true; return; }\n' +
'    offlineBanner.style.height = offlineBanner.offsetHeight + "px";\n' +
'    offlineBanner.style.overflow = "hidden";\n' +
'    void offlineBanner.offsetHeight;\n' +
'    offlineBanner.classList.add("vp-offline-leave12528");\n' +
'    offlineBanner.style.height = "0px";\n' +
'    offlineBanner.style.opacity = "0";\n' +
'    offlineLeaveTimer12528 = setTimeout(function () {\n' +
'      offlineLeaveTimer12528 = 0;\n' +
'      offlineSettle12528();\n' +
'      offlineBanner.hidden = true;\n' +
'    }, OFFLINE_LEAVE_MS12528);\n' +
'  }\n';

if (s.indexOf('offlineLeaveTimer12528') >= 0 && s.indexOf('__vpOfflineLeaveMs12528') >= 0) {
  console.log('prep: the banner already leaves on its own transition');
} else {
  if (s.split(OLD_JS).length - 1 !== 1) throw new Error('netState was not found exactly once');
  s = s.replace(OLD_JS, NEW_JS);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the banner collapses on its own transition, timed from one constant, and a flap restores it');
}

// The stylesheet half: the class the bundle adds, with the same 260ms the timer waits.
const CSS_ID = 'round12908-offline-leave';
const CSS = '<style id="' + CSS_ID + '">\n' +
'/* Round 12908 (worker 14): the offline banner entered over 400ms and left between frames, so everything under it jumped 86px\n' +
'   on desktop and 126px on a phone in a single frame. The leave now collapses it on the same curve family the enter uses, driven\n' +
'   by the transition rather than by a script that steps the height each frame: a backgrounded tab that stops painting still lands\n' +
'   where the transition says it lands. 260ms is window.__vpOfflineLeaveMs12528 in the bundle, and the two must stay one number.\n' +
'   Padding and margin collapse with the height because the app sets box-sizing: border-box everywhere, where height: 0 on its own\n' +
'   would leave the 24px of vertical padding standing. pointer-events: none so a banner on its way out cannot take a tap. */\n' +
'.offline-banner.vp-offline-leave12528{\n' +
'  padding-top:0;padding-bottom:0;margin-top:0;margin-bottom:0;opacity:0;overflow:hidden;pointer-events:none;\n' +
'  transition:height 260ms cubic-bezier(.4,0,.2,1),opacity 170ms linear,\n' +
'    padding-top 260ms cubic-bezier(.4,0,.2,1),padding-bottom 260ms cubic-bezier(.4,0,.2,1),\n' +
'    margin-bottom 260ms cubic-bezier(.4,0,.2,1);\n' +
'}\n' +
'</style>\n';
let html = fs.readFileSync(cwd + '/index.html', 'utf8');
if (html.indexOf('id="' + CSS_ID + '"') >= 0) {
  console.log('prep: the leave stylesheet is already there');
} else {
  if (html.split('</head>').length - 1 !== 1) throw new Error('index.html has more than one </head>');
  html = html.replace('</head>', CSS + '</head>');
  fs.writeFileSync(cwd + '/index.html', html);
  console.log('prep: the leave stylesheet is in index.html, one number with the bundle');
}

// The rename relink does, done here (the same four steps prep-12870.cjs uses): rename to the content hash, point index.html at
// the new name, record it in scripts/bundles.manifest, and leave the old name gone.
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

// The picture the round is decided by: the banner caught mid-collapse, with the page under it part-way up.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/banner-leave-mid.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-offline-banner-leaves-as-it-arrives.png';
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
// A hash pair AUTHORISES the removal; only a delete line performs it. Round 12610 shipped the pair without this and left the old
// bundle tracked on main, which blocked every other lane's relink until the desk swept it.
console.log('delete ' + oldBundle);
console.log('base ' + base);
console.log('old ' + oldBundle + ' ' + oldSha);
console.log('new ' + newBundle);

const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', newBundle, 'scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel].join(' '));
