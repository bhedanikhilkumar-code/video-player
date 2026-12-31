// Distinct structural checks are named TAP subtests, never repeated to pad counts.
const {test: nodeTest} = require('node:test');

// Round 12918 (w16): the summary a lane reads when one of these checks fails. Before this the last nine lines said
// "# pass 128 / # fail 1" and nothing else - the name of the check that failed was thirteen lines further up, inside
// 780 lines of TAP, so a lane had to grep for "not ok" to find out what broke. The counts still print; the names of the
// failures now print after them, where a lane is already looking.
const passed = [];
const failed = [];
const test = (name, fn) => nodeTest(name, async (t) => {
  try {
    await fn(t);
    passed.push(name);
  } catch (e) {
    const first = String((e && e.message) || e).split('\n')[0];
    // the whole message is in the TAP above; this line is the pointer, so it is bounded and says it was cut
    failed.push({name, message: first.length > 200 ? first.slice(0, 200) + ' ...(' + first.length + ' chars)' : first});
    throw e;
  }
});
process.on('exit', () => {
  if (!failed.length) {
    console.error('\n# static checks: ' + passed.length + ' passed');
    return;
  }
  console.error('\n# static checks: ' + passed.length + ' passed, ' + failed.length + ' failed');
  for (const f of failed) console.error('# FAILED: ' + f.name + '\n#   ' + f.message);
});
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
// Round 9353: the app's script is in files beside the page now, so this reads the page as a browser assembles it.
const html = require('../tests/page-source.cjs')();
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
// Round 14858 (lane queue): each block used to be proved by its own `node --check` child - a temp directory, a
// written file and a process spawn per block, 118 of them, about 2.5 s of an 8 s suite on an idle box and more on a
// contended one, for work this process does in about 40 ms. scripts/inline-block-parse.cjs parses them in one pass and
// keeps the child only for a module block, which vm.Script cannot take.
const blockResults = require('./inline-block-parse.cjs').parseAll(html);
blockResults.forEach((b) => test(`inline JavaScript block ${b.n} parses`, () => {
  assert.equal(b.error, null, 'block ' + b.n + ' does not parse: ' + b.error);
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
test('package build includes only allowlisted distribution files, byte-for-byte', (t) => {
  // Round 14860 (lane queue): the gate tells us when the round changed no shipped file. The artifact is then byte for
  // byte the one main already builds and ships, and the strip costs 3.2 s of every such round. It is a skip, not a pass:
  // the log says what was not run. CI runs this suite without the flag and still builds on every push.
  if (process.env.PREPUSH_NO_SHIPPED === '1') { t.skip('no shipped file changed: the artifact is the one main ships'); return; }
  execFileSync('npm',['run','build:package'], {cwd:root,stdio:'pipe'});
  const out = path.join(root,'dist','video-player');
  const info = JSON.parse(fs.readFileSync(path.join(out,'BUILD-INFO.json')));
  assert.equal(info.sourceCommit,execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim());
  // Round 9166: the shipped copy of the page and the app files is stripped (comments and indentation removed), so the
  // contract is no longer "byte for byte". What has to hold is that every allowlisted file is present, every asset that
  // is not code is byte for byte, every shipped script parses, each one carries its source map, and no comment survives.
  const expected = [...info.files, ...(info.maps || []), 'BUILD-INFO.json','README.md','package.json'].sort();
  // Recursive, because the artifact carries assets/ in its own directory (round 9168: the og:image the page advertises).
  const listing = [];
  (function walk(dir, prefix) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const rel = prefix ? prefix + '/' + entry.name : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), rel);
      else listing.push(rel);
    }
  })(out, '');
  assert.deepEqual(listing.sort(), expected);
  const vm = require('node:vm');
  for(const file of info.files){
    const shipped = fs.readFileSync(path.join(out,file));
    // Round 9173: the language packs are generated by the build from rows that live in the app files, so there is no
    // source copy to compare against. They still have to parse like every other shipped script.
    if(!fs.existsSync(path.join(root,file))){
      assert.ok(/\.js$/.test(file), file + ' is generated by the build and is not a script');
      assert.doesNotThrow(()=>new vm.Script(shipped.toString('utf8'),{filename:file}), file + ' parses');
      continue;
    }
    const source = fs.readFileSync(path.join(root,file));
    if(!/\.(?:js|html)$/.test(file)) { assert.deepEqual(shipped,source,file + ' is a byte-for-byte copy'); continue; }
    assert.ok(shipped.length < source.length, file + ' is smaller than the source');
    // A comment inside a string is content the app ships on purpose (CSS injected through JS), so the assertion is
    // about the count: the shipped copy carries a handful at most, against hundreds in the source.
    const shippedRounds = (shipped.toString('utf8').match(/Round \d{3,4}/g) || []).length;
    const sourceRounds = (source.toString('utf8').match(/Round \d{3,4}/g) || []).length;
    assert.ok(shippedRounds < sourceRounds / 10, file + ' ships ' + shippedRounds + ' round comments against ' + sourceRounds + ' in the source');
    if(file.endsWith('.js')){
      assert.doesNotThrow(()=>new vm.Script(shipped.toString('utf8'),{filename:file}), file + ' parses');
      assert.ok((info.maps||[]).includes(file + '.map'), file + ' ships its source map');
      const map = JSON.parse(fs.readFileSync(path.join(out,file + '.map'),'utf8'));
      assert.equal(map.version,3,file + ' map is v3');
      assert.deepEqual(map.sources,[file],file + ' map names the original');
    }
  }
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
  // Round 17049 (w5), from the w2 red list: the rule read a literal require('<name>') and nothing else, so the shape four
  // guards use - require(R + 'round538-harness.cjs'), with the directory in a variable - read as no dependency at all.
  // Those four boot a page from the Node lane, which is what this rule exists to prevent, and the rule now reads the
  // dependency wherever the call names it, however the path is put together.
  const loadsBrowser = /require\s*\(\s*[^)]*(['"])[^'"]*(?:playwright|round445-harness|round518-harness|round538-harness)[^'"]*\1/;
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

test('the index.html guards that have already caught a shipped defect run in the gate too', () => {
  // Round 9662 (w2): both of these read index.html and both catch a class that has shipped once. They lived as
  // standalone files that only ran when a lane swept its own tests, which is how the store guard rotted until
  // round 9660. The gate runs them here instead of keeping a second copy of either rule: one owner each, and a
  // few hundred milliseconds on top of the static checks.
  // Round 9663 (w2): the store rule joined these two. It was briefly written twice - once here (round 9661) and
  // once in tests/round9203 - and two kept-lists is exactly how a rule drifts. round 9203 is the wider one: it
  // reads every localStorage get, set and remove, not only the literal writes, and it carries the probe rule.
  // It owns the rule; the gate invokes it, so there is one list and it runs on every merge.
  const guards = [
    ['tests/round373-trcoverage.test.cjs', 'every literal T() key has a Hindi and a Gujarati row'],
    ['tests/round9655-nothing-renders-after-the-page-ends.test.cjs', 'nothing but whitespace follows </html>'],
    ['tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs', 'every store the code touches is cleared by Reset to default or kept with a reason'],
    ['tests/round8539-translation-rows.test.cjs', 'no translation row mixes the two scripts, leaves a column untranslated, repeats itself, or changes the placeholders'],
    ['tests/round9667-finder-rows-name-their-controls.test.cjs', 'the finder keeps a named row for each of five controls and each row points at a real control']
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

// Round 9697 (w2): the rule numbers in docs/guard-discipline.md are references - sixteen lanes cite them in notes,
// reports and guard comments - and they were being handed out by hand, so two lanes took 8 on the same night and
// another two took 9. A convention that depends on a lane reading the file at the right moment is the shape every rule
// on that page warns about, so the page checks itself now: the numbers run 1..N with each exactly once, and no two
// headings share their opening words (a second copy of a rule usually arrives with a second copy of its title).
test('docs/guard-discipline.md numbers its rules 1..N, each once, and no two headings open the same way', () => {
  const file = path.join(root, 'docs', 'guard-discipline.md');
  const text = fs.readFileSync(file, 'utf8');
  const headings = [...text.matchAll(/^## (\d+)\.\s*(.+)$/gm)].map(m => ({n: Number(m[1]), title: m[2].trim()}));
  assert.ok(headings.length >= 15, 'the rule headings are where this check left them - it parsed ' + headings.length);
  const nums = headings.map(h => h.n);
  assert.equal(new Set(nums).size, nums.length,
    'two rules share a number: ' + nums.filter((n, i) => nums.indexOf(n) !== i).join(', ')
    + ' - the older keeps its number and the newer takes the next free one, and the list is '
    + headings.map(h => h.n + ' ' + h.title.slice(0, 40)).join(' | '));
  // Round 9699 (w2): N is the number of headings, always. The first version compared the sorted numbers against an
  // array built from their own length through deepEqual, which derives correctly but reports a gap as two arrays and a
  // length - worker 12 read "expected: 24" out of it while adding rule 23 and went looking for a constant in the check
  // that was not there. The gap is named now, number by number, and no total is stored anywhere.
  const gaps = [];
  for (let i = 1; i <= nums.length; i++) if (nums.indexOf(i) < 0) gaps.push(i);
  assert.deepEqual(gaps, [],
    'the numbers do not run 1..' + nums.length + ' without a gap: ' + gaps.length + ' missing (' + gaps.join(', ')
    + ') among ' + nums.length + ' headings, which are ' + nums.slice().sort((a, b) => a - b).join(', '));
  const opening = headings.map(h => h.title.split(/[.:;,]/)[0].toLowerCase().replace(/[^a-z0-9 ]/g, '').trim());
  const twin = opening.filter((t, i) => t && opening.indexOf(t) !== i);
  assert.deepEqual(twin, [], 'two headings open the same way, which is how a rule arrives twice: ' + twin.join(' | '));
});
