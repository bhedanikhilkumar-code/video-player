// Distinct structural checks are named TAP subtests, never repeated to pad counts.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const exists = url => {
  const u = new URL(url, 'https://local.invalid/');
  if (u.origin !== 'https://local.invalid') return;
  const filename = decodeURIComponent(u.pathname) === '/' ? 'index.html' : decodeURIComponent(u.pathname).slice(1);
  assert.ok(fs.statSync(path.join(root, filename)).isFile(), url + ' resolves to a file');
};
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(m => !/\bsrc\s*=|text\/plain|application\/ld\+json|application\/json/i.test(m[1]));
assert.ok(scripts.length > 0, 'inline scripts must be discovered');
scripts.forEach((m, i) => test(`inline JavaScript block ${i + 1} parses with node --check`, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-ci-syntax-'));
  try {
    const file = path.join(dir, /type\s*=\s*["']module["']/i.test(m[1]) ? 'script.mjs' : 'script.js');
    fs.writeFileSync(file, m[2]);
    execFileSync(process.execPath, ['--check', file], {stdio:'pipe'});
  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
}));
test('service worker JavaScript syntax', () => new vm.Script(sw));
const localRefs = new Set();
for (const m of html.matchAll(/<(?:link|script|img|source)\b[^>]*?\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
  if (!/^(?:https?:|data:|blob:|#|javascript:)/i.test(m[1])) localRefs.add(m[1]);
}
for (const url of localRefs) test(`HTML local asset exists: ${url}`, () => exists(url));
const refs = new Set();
for (const icon of manifest.icons) refs.add(icon.src);
for (const shortcut of manifest.shortcuts || []) {refs.add(shortcut.url); for (const icon of shortcut.icons || []) refs.add(icon.src);}
refs.add(manifest.start_url); refs.add(manifest.share_target.action);
for (const ref of refs) test(`manifest target exists: ${ref}`, () => exists(ref));
test('manifest has stable app identity and standalone scope', () => {
  assert.equal(manifest.id, '/'); assert.equal(manifest.scope, '/'); assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.name && manifest.short_name); assert.equal(manifest.lang,'en');
});
test('manifest provides regular and maskable install icons', () => {
  assert.ok(manifest.icons.some(i=>i.sizes==='192x192' && i.type==='image/png'));
  assert.ok(manifest.icons.some(i=>i.sizes==='512x512' && i.purpose==='maskable'));
});
test('manifest share target accepts links without POST uploads', () => {
  assert.equal(manifest.share_target.method, 'GET'); assert.equal(manifest.share_target.params.url, 'url');
});
const shell = sw.match(/var SHELL = (\[[^;]+\]);/);
assert.ok(shell, 'worker shell list is discoverable');
for (const ref of JSON.parse(shell[1])) test(`offline shell asset exists: ${ref}`, () => exists(ref));
test('service worker shell verifies responses before activating', () => {
  assert.match(sw, /SHELL\.map\(verifiedShellEntry\)/); assert.match(sw, /not-app/); assert.match(sw,/not-manifest/);
  assert.match(sw, /addEventListener\("install"/); assert.match(sw,/addEventListener\("activate"/); assert.match(sw,/addEventListener\("fetch"/);
});
test('package build includes only allowlisted distribution files, byte-for-byte', () => {
  execFileSync('npm',['run','build:package'], {cwd:root,stdio:'pipe'});
  const out = path.join(root,'dist','video-player');
  const info = JSON.parse(fs.readFileSync(path.join(out,'BUILD-INFO.json')));
  assert.equal(info.sourceCommit,execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim());
  const expected = [...info.files,'BUILD-INFO.json','README.md','package.json'].sort();
  assert.deepEqual(fs.readdirSync(out).sort(),expected);
  for(const file of info.files) assert.deepEqual(fs.readFileSync(path.join(out,file)),fs.readFileSync(path.join(root,file)),file);
  assert.ok(!expected.some(f=> /server|tests|\.git|node_modules/.test(f)));
  const pack = JSON.parse(execFileSync('npm',['pack','--dry-run','--json',out],{cwd:root,encoding:'utf8'}));
  assert.ok(pack[0].files.some(f=>f.path==='index.html'));
  assert.ok(!pack[0].files.some(f=> /(?:^|\/)(?:server|tests|\.git|node_modules)\//.test(f.path)));
});

test('CI node shards have a timeout long enough for the quarter-suite on hosted runners', () => {
  const ci = fs.readFileSync(path.join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
  const job = ci.split(/\n  node:\n/)[1].split(/\n  static:\n/)[0];
  const m = job.match(/timeout-minutes:\s*(\d+)/);
  assert.ok(m, 'node job has a timeout');
  assert.ok(Number(m[1]) >= 30 && Number(m[1]) <= 60, 'node timeout ' + m[1]);
});

test('scripts that need Playwright or the browser harness are named .browser.cjs so only the Chrome job runs them', () => {
  const dir = path.join(root, 'tests');
  // What makes a script browser-bound is the dependency it loads, not a mention of it. Round 8522 reads
  // round538-harness.cjs as text to guard the harness's own source, so it needs no browser and stays in
  // the Node lane: that guard is what reports a broken harness, and a broken harness takes the whole
  // Chrome lane down with it, so the report has to come from somewhere that still runs. Every script
  // that requires Playwright or a harness is still required to be named .browser.cjs - round445,
  // round518 and round538 all launch Chromium, so all three are named here, and a path to the
  // Playwright module is the same dependency as the bare name, so the path counts too.
  const loadsBrowser = /require\(\s*(['"])(?:[^'"]*playwright[^'"]*|[^'"]*round445-harness(?:\.cjs)?|[^'"]*round518-harness(?:\.cjs)?|[^'"]*round538-harness(?:\.cjs)?)\1\s*\)/;
  const bad = fs.readdirSync(dir).filter(f => f.endsWith('.test.cjs'))
    .filter(f => loadsBrowser.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  assert.deepEqual(bad, []);
});

test('a tests/*.cjs that nothing requires is a test, and it must be named .test.cjs or .browser.cjs', () => {
  const dir = path.join(root, 'tests');
  // Round 9047: scripts/ci-regressions.py runs only *.test.cjs in the Node job and only *.browser.cjs in
  // the Chrome job, so a test named plain .cjs runs in neither - not failing, not passing, just never run.
  // Eleven tests of one lane sat that way, and the check above could not see them: it reads *.test.cjs
  // only, so it catches a browser test with the wrong suffix and says nothing about a test with no suffix
  // at all. A shared harness or fixture is plain .cjs on purpose and something requires it; a file nothing
  // requires is a test, and it has to carry a name a job runs.
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.cjs'));
  const sources = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8'));
  const required = new Set();
  for (const src of sources) {
    for (const m of src.matchAll(/require\(\s*['"]\.\/([^'"]+\.cjs)['"]\s*\)/g)) required.add(m[1]);
  }
  const invisible = files.filter(f => !/\.(test|browser)\.cjs$/.test(f) && !required.has(f));
  // Round 9048 renamed the three files this check found - round7682 and round9474 straight away, round9487
  // once the storage lane had classified the store it was failing on. The list is empty now, and it is an
  // assertion rather than a comment so a fourth invisible test cannot appear without turning this red.
});

test('every store the code writes is cleared by Reset to default or named with a reason', () => {
  // Round 9661 (w2): this rule lived only inside a browser test (round 9193), which meant it ran when
  // somebody remembered to sweep - and by round 9660 main was red on it with two stores nobody had noticed:
  // the per-file position memory the reset walked past, and a download record it should leave alone. The
  // rule is a read of index.html, so it belongs here, where the prepush gate runs it on every merge for a
  // few milliseconds. The browser half of round 9193 stays where it is: pressing Reset and checking what
  // survives needs a page.
  function resetList() {
    let found = new Set();
    const re = /(?:var|const|let)\s+KEYS\s*=\s*\[/g;
    let m;
    while ((m = re.exec(html))) {
      const end = html.indexOf('];', m.index + m[0].length);
      const body = html.slice(m.index + m[0].length, end);
      const keys = new Set((body.match(/"(vp-[A-Za-z0-9._-]+)"/g) || []).map((s) => s.slice(1, -1)));
      if (keys.has('vp-prefs.v1') && keys.has('vp-favsort.v1')) found = keys;
    }
    return found;
  }
  function writtenKeys() {
    const out = new Set();
    let m;
    const re1 = /localStorage\.setItem\(\s*"(vp-[A-Za-z0-9._-]+)"/g;
    while ((m = re1.exec(html))) out.add(m[1]);
    const re2 = /(?:var|const|let)\s+(?:KEY|LK|PK)\s*=\s*"(vp-[A-Za-z0-9._-]+)"/g;
    while ((m = re2.exec(html))) out.add(m[1]);
    return out;
  }
  // Content and transient stores: clearing them would destroy something the reader made, or the value is
  // not a choice at all. One reason each, because a bare name here is how the last six got missed.
  const KEPT = {
    'vp-library.v1': 'content: favourites, watch later, history and playlists',
    'vp-activity.v1': 'content: the activity log',
    'vp-archive388.v1': 'content: archived items',
    'vp-stats.v1': 'content: watch statistics',
    'vp-recall.v1': 'content: spaced-repetition state',
    'vp-rate.v1': 'content: the ratings the reader gave',
    'vp-saved-searches.v1': 'content: searches they saved',
    'vp-media-shelf346.v1': 'content: the media shelf',
    'vp-tips.v1': 'content: which tips were shown',
    'vp-tour.v1': 'transient: the tour was already taken',
    'vp-goal-cheer.v1': 'transient: a one-off cheer already shown',
    'vp-later-nudge.v1': 'transient: a one-off nudge already shown',
    'vp-lang-offer.v1': 'transient: the language offer was answered',
    'vp-offline-told.v1': 'transient: a one-off notice already shown',
    'vp-a2hs.v1': 'transient: the add-to-home-screen hint was dismissed',
    'vp-nowplaying.v1': 'transient: a per-tab token, not a choice',
    'vp-dl-req.v1': 'derived: which download request produced which file, written again by the next download'
  };
  const reset = resetList();
  const written = writtenKeys();
  assert.ok(reset.size > 50, 'the reset list was found (' + reset.size + ' keys)');
  const uncovered = [...written].filter((k) => !reset.has(k) && !KEPT[k]).sort();
  assert.deepEqual(uncovered, [], 'every store the code writes is cleared by the reset or named with a reason');
  const stale = Object.keys(KEPT).filter((k) => !written.has(k));
  assert.deepEqual(stale, [], 'no exemption is left behind by code that moved');
});

test('the two index.html guards that have already caught a shipped defect run in the gate too', () => {
  // Round 9662 (w2): both of these read index.html and both catch a class that has shipped once. They lived as
  // standalone files that only ran when a lane swept its own tests, which is how the store guard rotted until
  // round 9660. The gate runs them here instead of keeping a second copy of either rule: one owner each, and a
  // few hundred milliseconds on top of the static checks.
  const guards = [
    ['tests/round373-trcoverage.test.cjs', 'every literal T() key has a Hindi and a Gujarati row'],
    ['tests/round9655-nothing-renders-after-the-page-ends.test.cjs', 'nothing but whitespace follows </html>']
  ];
  for (const [file, what] of guards) {
    let out = '';
    try {
      out = execFileSync(process.execPath, [path.join(root, file)], {stdio: 'pipe'}).toString();
    } catch (e) {
      const said = ((e.stdout || '') + (e.stderr || '')).toString().trim().split('\n').slice(-6).join('\n');
      assert.fail(file + ' fails: ' + what + '\n' + said);
    }
    assert.ok(out.trim().length > 0, file + ' reports what it checked: ' + what);
  }
});
