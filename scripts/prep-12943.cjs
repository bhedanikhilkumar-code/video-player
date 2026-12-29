// Round 12943 (worker 14): the offline banner's own text, as a reader meets it.
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-next-component.cjs: the banner is one 192-character,
// 29-word paragraph at 14px/600 - 3.24 lines on the desktop page, 5.24 on the phone - one weight and one colour for four sentences,
// so "You're offline.", the only part that is a state, reads exactly like the sentence about YouTube needing a connection. A person
// scanning the page gets no entry point.
//
// The repair splits the paragraph at the sentence boundary it already has, in all three languages, into a lead and a detail: the lead
// is the app's own first sentence set at 15px/700, the detail is the rest of the same sentence at 13px/500. No word is added, removed
// or rewritten in any language - the two strings are cut from the existing I18N row and the existing I18N_GU value at their own ". ",
// and the test puts them back together and compares against the string that was there before.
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

// The three sentences, exactly as the app carries them today. Everything that reads them is inside the "not yet split" branch, so a
// second run of this prep - the one land.py does - finds the work already done instead of failing to find the row it replaced.
const alreadySplit = s.indexOf('"#offlineLead"') >= 0 && s.indexOf('"#offlineDetail"') >= 0;
if (alreadySplit) {
  console.log('prep: the banner already carries its lead and detail as two translated rows');
} else {
  const ROW = /^(\s*)\["#offlineBanner", ("(?:[^"\\]|\\.)*"), ("(?:[^"\\]|\\.)*")\],$/m;
  const GU = /^(\s*)"#offlineBanner": ("(?:[^"\\]|\\.)*"),$/m;
  const rowM = s.match(ROW);
  const guM = s.match(GU);
  if (!rowM) throw new Error('the #offlineBanner I18N row was not found');
  if (!guM) throw new Error('the #offlineBanner I18N_GU key was not found');
  const en = JSON.parse(rowM[2]);
  const hi = JSON.parse(rowM[3]);
  const gu = JSON.parse(guM[2]);
  const cut = (t, lang) => {
    const k = t.indexOf('. ');
    if (k < 0) throw new Error('no sentence boundary in ' + lang + ': ' + t.slice(0, 40));
    const lead = t.slice(0, k + 1), detail = t.slice(k + 2);
    if (!lead || !detail) throw new Error('empty half in ' + lang);
    return [lead, detail];
  };
  const [enLead, enDetail] = cut(en, 'en');
  const [hiLead, hiDetail] = cut(hi, 'hi');
  const [guLead, guDetail] = cut(gu, 'gu');
  if (enLead.length > 40 || hiLead.length > 40 || guLead.length > 40) throw new Error('the lead is not the short first sentence');
  const esc = (t) => JSON.stringify(t);
  const rows = rowM[1] + '["#offlineLead", ' + esc(enLead) + ', ' + esc(hiLead) + '],\n' +
               rowM[1] + '["#offlineDetail", ' + esc(enDetail) + ', ' + esc(hiDetail) + '],';
  s = s.replace(ROW, rows);
  const guKeys = guM[1] + '"#offlineLead": ' + esc(guLead) + ',\n' +
                 guM[1] + '"#offlineDetail": ' + esc(guDetail) + ',';
  s = s.replace(GU, guKeys);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the banner is two translated rows - lead "' + enLead + '" / detail starts "' + enDetail.slice(0, 32) + '..."');

  // The markup: the same two strings, in the same order, in the static page as well, so the banner is right before the translation
  // pass runs and for anyone who never runs it.
  let html = fs.readFileSync(cwd + '/index.html', 'utf8');
  const MARK = /(\n\s*<div class="offline-banner" id="offlineBanner" role="alert" hidden>)([\s\S]*?)(\n\s*<\/div>)/;
  const markM = html.match(MARK);
  if (!markM) throw new Error('the banner markup was not found in index.html');
  const block = markM[1] + '\n' +
    '    <strong class="offline-lead12528" id="offlineLead">' + enLead + '</strong>\n' +
    '    <span class="offline-detail12528" id="offlineDetail">' + enDetail + '</span>' + markM[3];
  html = html.replace(MARK, block);
  fs.writeFileSync(cwd + '/index.html', html);
  console.log('prep: the banner markup is a lead and a detail');
}

// The look: the lead carries the state, the detail carries the consequences. Size and weight only - the colour stays exactly as it
// was, so the contrast on the banner's own gradient is untouched by this round.
let html = fs.readFileSync(cwd + '/index.html', 'utf8');
const CSS_ID = 'round12943-offline-lead';
const CSS = '<style id="' + CSS_ID + '">\n' +
'/* Round 12943 (worker 14): the offline banner was one 14px/600 paragraph - 3.24 lines on the desktop page and 5.24 on the phone - so\n' +
'   "You\'re offline.", the only part that is a state, read exactly like the sentence about YouTube needing a connection. The same\n' +
'   sentences now separate at the boundary they already had: the lead at 15px/700, the detail at 13px/500 with 4px between them.\n' +
'   Colour is untouched, so the contrast on the banner\'s gradient is the contrast it always had. */\n' +
'.offline-banner .offline-lead12528{display:block;font-size:15px;font-weight:700;line-height:1.35}\n' +
'.offline-banner .offline-detail12528{display:block;margin-top:4px;font-size:13px;font-weight:500;line-height:1.5}\n' +
'</style>\n';
if (html.indexOf('id="' + CSS_ID + '"') >= 0) {
  console.log('prep: the lead stylesheet is already there');
} else {
  if (html.split('</head>').length - 1 !== 1) throw new Error('index.html has more than one </head>');
  html = html.replace('</head>', CSS + '</head>');
}
fs.writeFileSync(cwd + '/index.html', html);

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

// The picture the round is decided by: the banner as a reader meets it on a phone.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/banner-lead-after-phone.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-banner-says-what-it-is-first.png';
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
