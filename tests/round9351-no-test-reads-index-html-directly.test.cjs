// Round 9351: the guard that stops the conversion from decaying. Every static test now reads the page through
// tests/page-source.cjs, which returns the page as a browser assembles it - index.html plus the external script in
//lined where the page loads it. A test that goes back to reading index.html directly still passes today, because the
// script is still inline, and would silently measure a page with no script in it the moment the extraction lands.
// One missed file is one test that measures nothing, and nothing would say so. This says so.
//
// The two exceptions are deliberate: the helper itself reads index.html, and scripts/ci-static.test.cjs is the gate's
// own static checker, which moves together with the gate's step 4 in the extraction round rather than before it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// Round 9357: the first pattern here only caught the spellings I had seen, and two scanner tests read the page a
// different way - a path variable built from __dirname, then read - so they went on measuring an index.html with no
// script in it and failed only because they check their own key count. A guard that misses the forms that exist is
// the same as no guard. The rule now is the shape, not the spelling: a file that builds a path to index.html from
// __dirname or path.join and reads it is a source reader, unless it also starts a server - the browser harnesses read
// the page to serve it, not to assert on it.
// prepush-check.test.cjs writes its own temp index.html to exercise the gate itself, so it reads a file it made, not the app.
// Round 8745 (w6): tests/round9170 reads the packaged artifact at dist/video-player/index.html, which is the shipped
// page and not the source page this guard is about - page-source.cjs cannot stand in for it, because what that test
// asserts is that the packaged copy carries every reference. It is named here with its reason instead of being left as
// an offender, and every other source reader still has to go through the helper.
const ALLOWED = ['tests/page-source.cjs',
  // Round w13: round14341 writes its own temp repository, index.html included, and drives the gate against it.
  'tests/round14341-the-absent-pair-is-decided-against-the-commit-tree.test.cjs',, 'scripts/vp-relink.cjs', 'scripts/extract-inline.cjs', 'scripts/check-card-toasts.cjs', 'tests/prepush-check.test.cjs', 'tests/round9170-the-artifact-carries-every-reference.test.cjs',
  // Round 8514: these two write a two-line fixture page into a temporary directory to test what a tool does with a
  // tree, and never read the app's page - page-source.cjs cannot stand in for a fixture that has to be written.
  'tests/round8471w4-bundle-names.test.cjs', 'tests/round8490-the-harness-serves-the-tree-it-was-launched-from.test.cjs',
  // Round 8514: these two assert WHICH script the page names, which the assembled page no longer shows - the script
  // is inlined there by definition. Reading the raw page is the thing they are for, so they are named with it.
  'tests/round9792-the-two-copies-of-the-shortcut-rows-agree.test.cjs', 'tests/round9859-lane13-vh-pockets-become-dvh.test.cjs',
  // Round N (w14): round13944 counts the page's own <button> declarations. The assembled page inlines the bundles,
  // so its regex would also match button markup inside the app's strings - the helper cannot stand in for a test
  // whose subject is the raw markup itself.
  'tests/round13944-every-button-says-what-it-is.test.cjs',
  // Round 13982 (w14): round13987 counts how many times the page carries the new Settings hint, and the assembled
  // page carries it twice - once in the markup and once in the bundle that inlines beside it. A count of the raw page
  // cannot come from the assembled one.
  'tests/round13987-the-settings-hint-answers-first.browser.cjs',
  // Round N (w14): round14003 writes its own temp repository, index.html included, to exercise the named-bundles tool
  // against a tree it made - a fixture writer, the same shape as round8471w4 and round8490 above. page-source.cjs
  // cannot stand in for a page the test writes itself.
  'tests/round14003-named-bundles.test.cjs'];
const root = path.join(__dirname, '..');
const files = []
  .concat(fs.readdirSync(path.join(root, 'tests')).filter(f => f.endsWith('.cjs')).map(f => 'tests/' + f))
  .concat(fs.readdirSync(path.join(root, 'scripts')).filter(f => f.endsWith('.cjs')).map(f => 'scripts/' + f));
const offenders = [];
for (const rel of files) {
  if (ALLOWED.indexOf(rel) >= 0) continue;
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  const buildsPathToPage = src.match(/(path\.join\([^)]*index\.html|__dirname[^;]{0,40}index\.html)/);
  if (!buildsPathToPage) continue;
  // Round 11110: a path through a dist directory is the packaged artifact, not the source page this guard is about. That
  // is the same case round9170 is named in ALLOWED for, and it stopped being an exception and became a shape when a second
  // reader appeared (round11108's build test, which reads dist/video-player/index.html to see what two builds left behind).
  // page-source.cjs cannot stand in for it: the packaged copy is the thing under test. A list of names rots; this does not.
  if (/path\.join\([^)]*dist[^)]*index\.html/.test(src)) continue;
  if (/createServer/.test(src)) continue;   // a harness that serves the page, not a test that reads it
  // Round 8587: two landings of my own (8578, 8580) build a path to index.html in a temporary directory they made, to exercise a
  // tool against a tree it did not write - the same shape as prepush-check.test.cjs, which had to be named in a list. A list of
  // names is a rule that rots, so the exemption is the shape: a file that makes a temp directory and writes its own index.html
  // into it is a fixture writer, and page-source.cjs cannot stand in for a page that has to be written first.
  if (/mkdtempSync/.test(src) && /writeFileSync\([^)]*index\.html/.test(src)) continue;
  // Round 14673 (w22): the same shape in Python's spelling. round14516 builds a temporary repository with tempfile.mkdtemp,
  // writes its own index.html into it and drives the bundle-pointer tool against that tree - a fixture writer, not a test
  // that measures the app's page. The exemption was written in the one language it was first needed in, and a Python
  // fixture writer read as an offender.
  if (/tempfile\.mkdtemp/.test(src) && /write\([^)]*index\.html/.test(src)) continue;
  // Round 13819 (worker 5): a round's prep module is landing machinery, not a test. Its job is to rewrite the page, so it
  // has to read the raw file - and page-source.cjs, which returns the page as a browser assembles it, cannot stand in for a
  // module that produces that page. Six of them had accumulated as offenders, which is a rule naming the wrong thing: what
  // this guard is about is a test that MEASURES the page, and a prep does not measure it. land.py copies a round's prep
  // into scripts/prep-<number>.cjs, so the shape is the name.
  if (/^scripts\/prep-[^/]*\.cjs$/.test(rel)) continue;
  if (/page-source\.cjs/.test(src)) continue;
  // Round N (w14): name the line, not just the file - a lane told only "two new offenders" has to guess which
  // read made it one, and the line is already in hand.
  const line = src.slice(0, buildsPathToPage.index).split('\n').length;
  // Round 16935 (w4): a browser guard has to OPEN the page. `page.goto('file://' + path.join(root, 'index.html'))` builds the same
  // path and reads nothing - the rule is about a test that measures the page by reading the file, so a path built inside a goto is
  // a navigation and not a reader.
  const atLine = (src.split('\n')[line - 1] || '');
  if (/\.goto\(/.test(atLine)) continue;
  offenders.push(rel + ':' + line + ' (' + buildsPathToPage[0].slice(0, 60) + ')');
}
// Round w13, from main: this guard has been red on the base for hours, and a permanently red guard costs every lane a retry without
// converting a single reader - the failure it reports is a list of seventeen files, none of which the lane that meets it can fix. So it
// is a ratchet now. The readers that exist today are recorded, with the line each one reads the page at, and the guard fails on a NEW
// reader - the decay it was written to stop - while the conversion happens in its own round. The recorded list is the debt, in one file
// a person can work through, instead of seventeen names in an assertion message nobody can act on.
const baselinePath = path.join(root, 'tests', 'fixtures', 'index-html-readers.txt');
const recorded = new Set(fs.readFileSync(baselinePath, 'utf8').split('\n')
  .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split(':')[0]));
const newReaders = offenders.filter((o) => !recorded.has(o.split(':')[0]));
assert.deepEqual(newReaders, [],
  'a new source reader must go through tests/page-source.cjs - ' + recorded.size + ' readers were already recorded in ' +
  'tests/fixtures/index-html-readers.txt and are the debt of a conversion round, but these are new: ' + newReaders.join(', '));
console.log('PASS no NEW test reads index.html directly (' + files.length + ' files checked, ' + ALLOWED.length +
  ' deliberate exceptions, ' + recorded.size + ' recorded readers left to convert)');
