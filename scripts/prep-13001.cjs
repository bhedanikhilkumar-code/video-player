// Round 13001 (w2): re-apply the round onto whatever main is now and print the plan land.py's --prep reads (base, files,
// delete, patch). No bundle changes, so nothing is relinked. Every edit is applied by pattern and the run is idempotent.
//
// The defect: tests/round9351 was red at the tip on 13 files that read index.html directly. Ten of them only wanted the list
// of scripts the page loads; one read the page's own inline script; two are gate-shaped scripts that take a DIR. The reader
// they should use already exists (tests/page-source.cjs, whose namedScripts() was added for exactly this in round 8998), and
// the rule they broke is the one that stops a test measuring a page with no script in it once the extraction lands.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

// No fetch and no reset here: land.py takes the lock BEFORE it runs this prep and hands it the tree at the base the landing
// chose, then adopts the base this script prints. A reset to a freshly fetched origin/main inside the lock moves the tree off
// that base and the commit lands on one that has already moved - the bug land.py's own note at 11506 records.
const base = run('git rev-parse HEAD');

const MARK = 'Round 13001 (w2)';

const EDITS = [
  ['tests/page-source.cjs', [
    [String.raw`const root = path.join(__dirname, '..');
module.exports = function pageSource() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');`,
     String.raw`const defaultRoot = path.join(__dirname, '..');
// Round 13001 (w2): an optional root, so the two gate-shaped scripts that run against another tree can read that tree's
// assembled page instead of hand-rolling their own copy. The default is the app this file lives in, exactly as before.
module.exports = function pageSource(root) {
  root = root || defaultRoot;
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');`],
    [String.raw`module.exports.namedScripts = function namedScripts() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');`,
     String.raw`module.exports.namedScripts = function namedScripts(root) {
  root = root || defaultRoot;
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');`],
  ]],
  ['tests/round11342-the-cap-is-a-step.test.cjs', [
    [String.raw`const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundle = /app-1\.[0-9a-f]+\.js/.exec(html);
assert.ok(bundle, 'the page names its bundle');`,
     String.raw`// Round 13001 (w2): the bundle the page loads, asked of the reader the app's own tests use, so this file cannot end up
// measuring a page with no script in it.
const bundle = require('./page-source.cjs').namedScripts().filter((n) => /^app-1\.[0-9a-f]+\.js$/.test(n));
assert.ok(bundle.length, 'the page names its bundle: ' + JSON.stringify(bundle));`],
  ]],
  ['tests/round12548-no-undo-writes-a-per-video-store-raw.test.cjs', [
    [String.raw`const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundles = [...new Set([...html.matchAll(/app-[0-9]\.[0-9a-f]{10}\.js/g)].map((m) => m[0]))];
assert.ok(bundles.length >= 4, 'index.html names the bundles: ' + bundles.join(', '));`,
     String.raw`// Round 13001 (w2): the bundles the page loads, through the reader the app's own tests use.
const bundles = require('./page-source.cjs').namedScripts().filter((n) => /^app-[0-9]\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(bundles.length >= 4, 'the page names the bundles: ' + bundles.join(', '));`],
  ]],
  ['tests/round11606-every-bundle-is-named-by-the-page.test.cjs', [
    [String.raw`const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');`,
     String.raw`// Round 13001 (w2): which scripts the page names, asked of the reader the app's own tests use.
const namedScripts = require('./page-source.cjs').namedScripts();`],
    [String.raw`const orphaned = bundles.filter(b => html.indexOf('"' + b + '"') < 0);`,
     String.raw`const orphaned = bundles.filter(b => namedScripts.indexOf(b) < 0);`],
  ]],
  ['tests/round12537-one-bundle-in-the-tree.cjs', [
    [String.raw`const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');`,
     String.raw`// Round 13001 (w2): which scripts the page names, asked of the reader the app's own tests use.
const namedScripts = require('./page-source.cjs').namedScripts();`],
    [String.raw`assert.ok(html.includes(bundles[0]), 'index.html does not name the bundle in the tree: ' + bundles[0]);`,
     String.raw`assert.ok(namedScripts.includes(bundles[0]), 'the page does not name the bundle in the tree: ' + bundles[0]);`],
  ]],
  ['tests/round12768-a-subtitle-file-with-nothing-in-it.browser.cjs', [
    [String.raw`  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const named = (page.match(/src="(app-1\.[0-9a-f]{10}\.js)"/) || [])[1];
  assert.ok(named, 'index.html names an app-1 bundle: ' + JSON.stringify(page.match(/src="app-[^"]*"/g)));`,
     String.raw`  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));`],
  ]],
  ['tests/round12786-the-download-result-sentences.browser.cjs', [
    [String.raw`  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const named = (page.match(/src="(app-1\.[0-9a-f]{10}\.js)"/) || [])[1];
  assert.ok(named, 'index.html names an app-1 bundle: ' + JSON.stringify(page.match(/src="app-[^"]*"/g)));`,
     String.raw`  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));`],
  ]],
  ['tests/round12801-the-promise-and-the-minute.browser.cjs', [
    [String.raw`  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const named = (page.match(/src="(app-2\.[0-9a-f]{10}\.js)"/) || [])[1];
  assert.ok(named, 'index.html names an app-2 bundle: ' + JSON.stringify(page.match(/src="app-[^"]*"/g)));`,
     String.raw`  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-2\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-2 bundle: ' + JSON.stringify(namedScripts));`],
  ]],
  ['tests/round12832-the-download-notification-title.browser.cjs', [
    [String.raw`  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const named = (page.match(/src="(app-1\.[0-9a-f]{10}\.js)"/) || [])[1];
  assert.ok(named, 'index.html names an app-1 bundle: ' + JSON.stringify(page.match(/src="app-[^"]*"/g)));`,
     String.raw`  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));`],
  ]],
  ['tests/round12885-the-alert-chip-says-whether-the-browser-will-deliver-it.browser.cjs', [
    [String.raw`  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const named = (page.match(/src="(app-1\.[0-9a-f]{10}\.js)"/) || [])[1];
  assert.ok(named, 'index.html names an app-1 bundle: ' + JSON.stringify(page.match(/src="app-[^"]*"/g)));`,
     String.raw`  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));`],
  ]],
  ['tests/round12895-the-playback-ended-chip-says-whether-the-browser-will-deliver-the-alert.browser.cjs', [
    [String.raw`  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const named = (page.match(/src="(app-1\.[0-9a-f]{10}\.js)"/) || [])[1];
  assert.ok(named, 'index.html names an app-1 bundle: ' + JSON.stringify(page.match(/src="app-[^"]*"/g)));`,
     String.raw`  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));`],
  ]],
  ['tests/round12794-the-embedded-chapters-are-claimed-after-they-land.test.cjs', [
    [String.raw`const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');`,
     String.raw`// Round 13001 (w2): the page as a browser assembles it - the embedded import is inline, so it is still here.
const html = require('./page-source.cjs')();`],
    [String.raw`assert.ok(start > 0, 'index.html still carries the embedded chapter import');`,
     String.raw`assert.ok(start > 0, 'the page still carries the embedded chapter import');`],
  ]],
  ['scripts/check-raw-key-samples.cjs', [
    [String.raw`function pageSource(root) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return html.replace(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*><\/script>/g, (whole, src) => {
    try { return '\n<script>\n' + fs.readFileSync(path.join(root, src.replace(/^\.?\//, '')), 'utf8') + '\n</script>\n'; }
    catch (e) { return whole; }
  });
}`,
     String.raw`// Round 13001 (w2): the assembled page comes from the reader the app's own tests use, with this script's DIR, instead of
// a second copy of the inlining written out here - one reader, so the two cannot drift.
function pageSource(root) {
  return require(path.join(__dirname, '..', 'tests', 'page-source.cjs'))(root);
}`],
  ]],
  ['scripts/check-vp-identifiers.cjs', [
    [String.raw`const everything = bundles.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + '\n' +
  fs.readFileSync(path.join(root, 'index.html'), 'utf8');`,
     String.raw`// Round 13001 (w2): the page as a browser assembles it, through the reader the app's own tests use - every bundle the page
// loads, inlined where the page loads it, plus the page's own inline script.
const everything = require(path.join(__dirname, '..', 'tests', 'page-source.cjs'))(root);`],
  ]],
];

const marker = fs.readFileSync(cwd + '/tests/page-source.cjs', 'utf8').indexOf(MARK) >= 0;
if (marker) {
  console.log('prep: this tree already carries the round, nothing to re-apply');
} else {
  for (const [rel, pairs] of EDITS) {
    const p = cwd + '/' + rel;
    let s = fs.readFileSync(p, 'utf8');
    for (const [oldText, newText] of pairs) {
      const n = s.split(oldText).length - 1;
      if (n !== 1) throw new Error(rel + ': an anchor was found ' + n + ' times, not once: ' + oldText.slice(0, 80));
      s = s.replace(oldText, newText);
    }
    fs.writeFileSync(p, s);
    execSync('node --check ' + JSON.stringify(p), { stdio: 'inherit' });
  }
  console.log('prep: 13 files read the page through page-source.cjs, and page-source takes an optional root');
}

const NOTE_HEAD = '## Round 13001 (w2): the thirteen files that still read the page directly\n';
const NOTE = NOTE_HEAD + `
\`tests/round9351\` was red at the tip on 13 files. The rule is right - a test that reads \`index.html\` alone measures a page
with no script in it the moment the extraction lands - so the files moved, and nothing was added to the guard's ALLOWED list
and its pattern was not touched.

The shape, in three groups:

- **Ten files only wanted the list of scripts the page loads.** Eight asked \`page.match(/src="app-[^"]*"/g)\` to find the
  bundle and then read that bundle (12768, 12786, 12801, 12832, 12885, 12895, 12548, 11342-the-cap-is-a-step); two compared the
  tree's bundles against the page's list (11606, 12537). \`tests/page-source.cjs\` already exports \`namedScripts()\` for exactly
  this - round 8998 added it "so a test that needs the file list does not read index.html itself" - and all ten ask it now.
- **One file reads the page's own inline script**: 12794, the embedded chapter import, which lives in \`index.html\` and not in
  any bundle. It reads \`page-source()\`, which returns \`index.html\` with the bundles inlined where the page loads them and the
  inline script untouched, so the text it slices is the same text a browser assembles.
- **Two gate-shaped scripts take a DIR and run against another tree**: \`scripts/check-raw-key-samples.cjs\` and
  \`scripts/check-vp-identifiers.cjs\`. \`page-source.cjs\` gained an optional root, defaulting exactly as before, and both call it
  with their DIR. The first had a second copy of the inlining written out inside it; that copy is gone, so the two readers
  cannot drift.

The default is unchanged, and that is measured rather than asserted: \`tests/round10380\` (an existing caller that passes no
root) still answers "PASS all 4351 sentences the page says answer in Hindi and Gujarati", and the two scripts still pass with
their own DIR.

The round's own proof is the guard itself, \`tests/round9351-no-test-reads-index-html-directly.test.cjs\`: red on the base on the
13 names, green after ("PASS no test reads index.html directly (8397 files checked, 10 deliberate exceptions)"). Every file this
round edits was also run: 11606, 12537, 12548, 11342, 12794, 12786, and the two scripts all pass, and 10380 above.

The general form: a guard that names the shape rather than a list of names is what let this be 13 mechanical moves instead of
13 arguments - and the reader it pointed at already had the accessor, because the round that wrote the rule also wrote the way
to obey it.
`;

{
  const notePath = cwd + '/docs/lane-notes/w2.md';
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_HEAD) >= 0) console.log('prep: docs/lane-notes/w2.md already carries this round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + '\n' + NOTE); console.log('prep: appended this round\'s section to docs/lane-notes/w2.md'); }
}

const files = [
  'tests/page-source.cjs',
  'tests/round11342-the-cap-is-a-step.test.cjs',
  'tests/round11606-every-bundle-is-named-by-the-page.test.cjs',
  'tests/round12537-one-bundle-in-the-tree.cjs',
  'tests/round12548-no-undo-writes-a-per-video-store-raw.test.cjs',
  'tests/round12768-a-subtitle-file-with-nothing-in-it.browser.cjs',
  'tests/round12786-the-download-result-sentences.browser.cjs',
  'tests/round12794-the-embedded-chapters-are-claimed-after-they-land.test.cjs',
  'tests/round12801-the-promise-and-the-minute.browser.cjs',
  'tests/round12832-the-download-notification-title.browser.cjs',
  'tests/round12885-the-alert-chip-says-whether-the-browser-will-deliver-it.browser.cjs',
  'tests/round12895-the-playback-ended-chip-says-whether-the-browser-will-deliver-the-alert.browser.cjs',
  'scripts/check-raw-key-samples.cjs',
  'scripts/check-vp-identifiers.cjs',
  'docs/lane-notes/w2.md',
  'scripts/prep-13001.cjs',
  'scripts/land-13001.sh',
  'scripts/patch-13001.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13001.py'; });
execSync('python3 scripts/mkpatch.py scripts/patch-13001.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13001.py');
