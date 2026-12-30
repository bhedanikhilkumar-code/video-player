// Round 12956 (worker 14): the update chip's message states.
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-chip-states.cjs, driving every state a person can
// reach from that chip: "Checking for an update..." while it runs, "You have the latest version." after the same build answers,
// "A new version is ready - reload the page to use it." after a deploy that names a new bundle, "You are offline - the check needs
// internet." on a press with no connection, and "Could not check. Try again." when a request the server accepts is never answered and
// the chip ends it at sixty seconds. Every one of them renders as the same 13px/400 muted grey hint, and while the check runs the
// button keeps its own label and only greys out - so in progress, action needed and failed all look identical until the sentence is
// read. The tone is the thing that tells a person which of the three they are looking at.
//
// The repair gives each state its own class and its own tone from the app's existing tokens: checking stays muted, the latest version
// is the ordinary ink at 600, a new version ready is the app's teal at 600, and a failure is the app's red at 600. The button also
// says it is busy while it is. No sentence changes and nothing new is said.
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

if (s.indexOf('vp-chipmsg-ready12528') >= 0) {
  console.log('prep: the chip already carries its states');
} else {
  const PRESS = 'uBtn.disabled = true; if (uMsg) uMsg.textContent = T("Checking for an update...");';
  const PRESS_NEW = 'uBtn.disabled = true; uBtn.setAttribute("aria-busy", "true");\n' +
    '      // Round 12956 (worker 14): every state of this chip rendered as the same muted hint, so in progress, action needed and\n' +
    '      // failed looked identical until the sentence was read. Each state now carries its own class, and the button says it is busy.\n' +
    '      if (uMsg) { uMsg.textContent = T("Checking for an update..."); uMsg.classList.remove("vp-chipmsg-ok12528", "vp-chipmsg-ready12528", "vp-chipmsg-failed12528"); uMsg.classList.add("vp-chipmsg-checking12528"); }';
  const DONE = 'function uDone(t) { clearTimeout(abortTimer); uBtn.disabled = false; if (uMsg) uMsg.textContent = t; }';
  const DONE_NEW = 'function uDone(t) {\n' +
    '      clearTimeout(abortTimer); uBtn.disabled = false; uBtn.removeAttribute("aria-busy");\n' +
    '      // The tone follows the answer the app already gives, in whatever language it is in: the sentence is compared to the app\'s\n' +
    '      // own strings through T(), so a Hindi or Gujarati answer is classified by the same rule as the English one.\n' +
    '      if (uMsg) {\n' +
    '        uMsg.textContent = t;\n' +
    '        uMsg.classList.remove("vp-chipmsg-checking12528", "vp-chipmsg-ok12528", "vp-chipmsg-ready12528", "vp-chipmsg-failed12528");\n' +
    '        uMsg.classList.add(t === T("A new version is ready - reload the page to use it.") ? "vp-chipmsg-ready12528" :\n' +
    '          (t === T("You have the latest version.") ? "vp-chipmsg-ok12528" : "vp-chipmsg-failed12528"));\n' +
    '      }\n' +
    '    }';
  const HTTP = '{ if (uMsg) uMsg.textContent = T("Update check needs a secure (https) page."); return; }';
  const HTTP_NEW = '{ if (uMsg) { uMsg.textContent = T("Update check needs a secure (https) page."); uMsg.classList.remove("vp-chipmsg-checking12528", "vp-chipmsg-ok12528", "vp-chipmsg-ready12528"); uMsg.classList.add("vp-chipmsg-failed12528"); } return; }';
  const OFFLINE = '{ if (uMsg) uMsg.textContent = T("You are offline - the check needs internet."); return; }';
  const OFFLINE_NEW = '{ if (uMsg) { uMsg.textContent = T("You are offline - the check needs internet."); uMsg.classList.remove("vp-chipmsg-checking12528", "vp-chipmsg-ok12528", "vp-chipmsg-ready12528"); uMsg.classList.add("vp-chipmsg-failed12528"); } return; }';
  for (const [old, name] of [[PRESS, 'press'], [DONE, 'uDone'], [HTTP, 'https'], [OFFLINE, 'offline']]) {
    if (s.split(old).length - 1 !== 1) throw new Error('the ' + name + ' site was not found exactly once');
  }
  s = s.replace(PRESS, PRESS_NEW).replace(DONE, DONE_NEW).replace(HTTP, HTTP_NEW).replace(OFFLINE, OFFLINE_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the chip has a class per state and a busy button while it checks');
}

// The tones, from the app's own tokens: checking muted, latest in ordinary ink, a new version in the app's teal, a failure in its red.
const CSS_ID = 'round12956-chipmsg-states';
const CSS = '<style id="' + CSS_ID + '">\n' +
'/* Round 12956 (worker 14): the update chip answered in five sentences that all rendered as the same 13px/400 muted hint, so a check\n' +
'   in progress, a new version waiting and a failure looked identical until the sentence was read. Each state now has a tone from the\n' +
'   app\'s existing tokens - muted while checking, ordinary ink for "latest", the app\'s teal for "a new version is ready", the app\'s red\n' +
'   for a failure - and the two terminal tones carry weight as well as colour, so the state is not carried by hue alone. */\n' +
'#updateCheckMsg.vp-chipmsg-checking12528{color:var(--ink2);font-weight:400}\n' +
'#updateCheckMsg.vp-chipmsg-ok12528{color:var(--ink);font-weight:600}\n' +
'#updateCheckMsg.vp-chipmsg-ready12528{color:var(--teal);font-weight:600}\n' +
'#updateCheckMsg.vp-chipmsg-failed12528{color:var(--red);font-weight:600}\n' +
'</style>\n';
let html = fs.readFileSync(cwd + '/index.html', 'utf8');
if (html.indexOf('id="' + CSS_ID + '"') >= 0) {
  console.log('prep: the chip state stylesheet is already there');
} else {
  if (html.split('</head>').length - 1 !== 1) throw new Error('index.html has more than one </head>');
  html = html.replace('</head>', CSS + '</head>');
  fs.writeFileSync(cwd + '/index.html', html);
  console.log('prep: the chip state stylesheet is in index.html');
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

// The picture the round is decided by: the chip saying a new version is ready, in its own tone.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/chip-ready-after.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-update-chip-says-which-state-it-is-in.png';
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
