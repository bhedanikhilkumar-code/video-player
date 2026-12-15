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
// Round 9784 (w2): two holes, both found by asking why this guard did not catch scripts/check-card-toasts.cjs when the
// extraction landed. First, the pattern required `fs.readFileSync` or `require('fs').readFileSync`, so a DESTRUCTURED
// `const { readFileSync } = require('node:fs')` and a bare call slipped past - that is how tests/round8851 went on
// scanning 8% of the page. Second, it required the filename inside the call, so a page path held in a variable
// (`const file = path.join(root, 'index.html'); fs.readFileSync(file, 'utf8')`) was invisible - that is how
// check-card-toasts.cjs stayed green through the extraction and reported 0 cards.
const PATS = [
  // a read of the page by name, with or without a receiver, one statement
  /readFileSync\(\s*(?:require\(\s*['"](?:node:)?path['"]\s*\)|path)?[^;]{0,200}?index\.html[^;]{0,80}?['"]utf8['"]\s*\)/,
  // a variable that holds the page path, read afterwards
  /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]{0,160}?(?:join|resolve)\([^;]{0,200}?['"]index\.html['"]/g,
];
const READS_IT = /readFileSync\(\s*([A-Za-z_$][\w$]*)/;
const ALLOWED = [
  // the helper every other test reads the page through
  'tests/page-source.cjs',
  // the extractor and the relinker move the script itself; they are the tools that own the page
  'scripts/extract-inline.cjs',
  'scripts/vp-relink.cjs',
  // the gate's own parser reads the page to parse it, and it follows the script files
  'scripts/prepush-parse.mjs',
  // harnesses and one static server read the page to SERVE it, not to assert on its text
  'tests/round538-harness.cjs',
  'tests/round445-harness.cjs',
  'tests/round518-harness.cjs',
  'tests/round490-sw.browser.cjs',
  // these two run a local static server: they read every file under the root to SERVE it, the page included
  'tests/round7673-clear-stops-queue-playback.browser.cjs',
  'tests/round7676-collections-load-says-the-queue-stopped.browser.cjs',
];
const root = path.join(__dirname, '..');
const files = []
  .concat(fs.readdirSync(path.join(root, 'tests')).filter(f => f.endsWith('.cjs')).map(f => 'tests/' + f))
  .concat(fs.readdirSync(path.join(root, 'scripts')).filter(f => f.endsWith('.cjs')).map(f => 'scripts/' + f));
const offenders = [];
for (const rel of files) {
  if (ALLOWED.indexOf(rel) >= 0) continue;
  if (rel === 'tests/round9351-no-test-reads-index-html-directly.test.cjs') continue; // this file holds the patterns
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  let hit = PATS[0].test(src);
  if (!hit) {
    // the variable form counts only when that variable is then read
    for (const m of src.matchAll(PATS[1])) {
      const name = m[1].replace(/\$/g, '\\$');
      if (new RegExp('readFileSync\\(\\s*' + name + '\\b').test(src)) { hit = true; break; }
    }
  }
  if (hit) offenders.push(rel);
}
assert.deepEqual(offenders, [],
  'every test reads the page through tests/page-source.cjs, so a test cannot quietly measure a page with no script in it: ' + offenders.join(', '));
console.log('PASS no test reads index.html directly (' + files.length + ' files checked, ' + ALLOWED.length + ' deliberate exceptions)');
