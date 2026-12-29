// Round 9967 (worker 17): the split has a shape of its own, and the isolate has two halves.
//
// Rounds 9923, 9964 and 9966 split a name out of a row, and 9965 isolated one inside an option. The inventory records
// that each site was closed, and it checks the marker still exists - but a marker is one line of a fix. The parts that
// make the fix work are quieter than that: the element has to set its own direction, it has to hold the name, it has to
// be appended to the row, and where a separator is written as its own text node the name has to be appended before it -
// append it after and the name moves to the other side of the label, which is the bug in the other direction. And an
// isolated name's edges are a pair: one U+2068 before it, one U+2069 after it, or the isolate swallows the rest of the
// string. So this test reads the tree for those parts, derived from the tree rather than listed, which means it covers
// every split that exists now and every split added later.
//
// It is a source test: no page, no browser.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
// Round 10805 (worker 17): the scan reads the bundles index.html names, not every app-*.js in the tree. A bundle left
// behind by a rename is not part of the page, and counting its statements reported a tree the app never loads - 31 sites
// where the page has 16. The list below is the page's own, and the assertion under it fails if that ever drifts.
const pageSource = require('./page-source.cjs');
function namedBundles(root) {
  // Round 8998: the names come from page-source, so this test does not read index.html itself (round 9351).
  return pageSource.namedScripts().filter((f) => /^app-[0-9]\.[0-9a-f]+\.js$/.test(f));
}
const FILES = ['index.html', ...namedBundles(ROOT)];
  // Round 10805: the scan reads the bundles the page names, not the directory. This reads the source because the rule it
  // guards is where the file list comes from; a leftover bundle in the tree then cannot inflate what this test reports.
  assert.ok(!/readdirSync\(ROOT\)\.filter\(\(f\) => \/\^app-/.test(fs.readFileSync(__filename, 'utf8')),
    'the scan reads the bundles the page names, not the directory');

const NAME_EXPR = /\.title\b|\.name\b|customName|hostOf|it\.url|\bnm\d{3,}\b/;
const SEPARATOR = /['"][^'"]*[-·][^'"]*['"]/;

const splits = [];
const isolated = [];
for (const f of FILES) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8');

  const re = /var\s+([A-Za-z_$][\w$]*)\s*=\s*document\.createElement\((['"])bdi\2\)/g;
  let m;
  while ((m = re.exec(s))) {
    const name = m[1];
    const at = m.index;
    const win = s.slice(at, at + 1600);
    const appendAt = win.indexOf('appendChild(' + name + ')');
    const textNodeAt = win.indexOf('createTextNode(');
    splits.push({ file: f, name, win, at, appendAt, textNodeAt });
  }

  // every FSI in the source, with the statement it sits in
  let i = s.indexOf('\\u2068');
  while (i >= 0) {
    const stmtStart = Math.max(0, s.lastIndexOf(';', i) + 1);
    let stmtEnd = s.indexOf(';', i);
    if (stmtEnd < 0) stmtEnd = s.length;
    isolated.push({ file: f, stmt: s.slice(stmtStart, stmtEnd + 1), at: i });
    i = s.indexOf('\\u2068', i + 1);
  }
}

// 1. There are splits to check, and the test is not passing on an empty list.
assert.ok(splits.length >= 3, 'the tree still holds the splits this test is about: found ' + splits.length);

// 2. Every split's element sets its own direction, holds the name, and is appended to the row.
for (const sp of splits) {
  const where = sp.file + ' :: ' + sp.name;
  assert.match(sp.win, new RegExp(sp.name + '\\.dir\\s*=\\s*([\'"])auto\\1'), where + ': the isolate sets its own direction to auto');
  const own = sp.win.slice(sp.win.indexOf(sp.name + '.textContent'));
  assert.match(own.slice(0, 400), NAME_EXPR, where + ': the isolate holds the name, not a label');
  assert.ok(sp.appendAt > 0, where + ': the isolate is appended to the row');
  // A separator written as its own text node, close enough to be the same append chain as the name - 9923's rows set the
  // label with textContent instead, so there is nothing to order there.
  const tn = sp.win.indexOf('createTextNode(', sp.appendAt);
  if (sp.appendAt > 0 && tn > sp.appendAt && tn - sp.appendAt < 300) {
    assert.match(sp.win.slice(tn, tn + 300), SEPARATOR, where + ': the text node after the name carries the separator');
  } else if (sp.textNodeAt > 0 && sp.textNodeAt < sp.appendAt && sp.appendAt - sp.textNodeAt < 300 &&
             SEPARATOR.test(sp.win.slice(sp.textNodeAt, sp.appendAt))) {
    // A text node before the name is not the bug by itself - round 9969's mix row writes its ordinal ("1. ") there, and
    // that is the row's own order. The bug is a separator written before the name, so the rule reads what the node says.
    assert.fail(where + ': the separator text node is appended before the name, which puts the name on the wrong side of the label');
  }
}

// 3. Every isolated name is a pair: the FSI comes before the name and a PDI closes it before the statement ends.
assert.ok(isolated.length >= 1, 'the tree still holds the isolated name this test is about: found ' + isolated.length);
for (const iso of isolated) {
  const at = iso.stmt.indexOf('\\u2068');
  const close = iso.stmt.indexOf('\\u2069');
  const name = iso.stmt.search(NAME_EXPR);
  assert.ok(at >= 0, iso.file + ': the statement opens the isolate');
  assert.ok(close > at, iso.file + ': and closes it, or the isolate swallows the rest of the string');
  assert.ok(name > at && name < close, iso.file + ': with the name between the two, not outside them');
}

console.log('PASS ' + splits.length + ' split(s) set their direction, hold the name and append it before any separator; ' +
  isolated.length + ' isolated name(s) are a closed pair');
