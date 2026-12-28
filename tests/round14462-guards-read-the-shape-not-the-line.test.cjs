#!/usr/bin/env node
// Round 14462 (lane queue): a guard reads the shape of the code, not a minified line.
//
// Three guards were red on main on 2026-12-26 because each pinned text that moved under it: round13805 pinned a whole
// queue-cut statement, round347 pinned a whole minified statement, round11790 pinned the number of literals it expected.
// This guard holds the rule for the two in this round and recomputes the downloader premise from the page, so the number
// in the guard cannot drift away from the line it describes.
//
// Red on the base: round347 still carries the minified pin, round11790 still asks for six literals, and docs/
// guard-discipline.md has no section 80.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// 1. the media-resume guard matches the call by shape.
const resume = read('tests/round347-media-resume.test.cjs');
assert.ok(!resume.includes('if\\(k==="vp-media-progress347.v1"\\)s\\[k\\]=cleanMediaProgress347'),
  'the media-resume guard no longer pins the whole minified statement');
assert.ok(resume.includes('cleanMediaProgress347\\(s\\[k\\]\\)'),
  'it still names the call it is about: cleanMediaProgress347(s[k])');

// 2. the downloader premise reads the count the page gives it.
const dl = read('tests/round11790-the-downloader-errors-are-translated.test.cjs');
assert.ok(!/literals\.size >= 6/.test(dl), 'the downloader premise no longer asks for six literals');
const floor = dl.match(/literals\.size >= (\d+)/);
assert.ok(floor, 'the downloader premise states a floor: ' + (floor && floor[0]));

const page = require(path.join(root, 'tests', 'page-source.cjs'))();
const found = new Set();
for (const m of page.matchAll(/showErr\((?!T\()"([^"]{6,200})"/g)) found.add(m[1]);
for (const m of page.matchAll(/"(The queue is full \(\d+ items\)\.[^"]*)"/g)) found.add(m[1]);
assert.ok(found.size >= Number(floor[1]),
  'the page still carries at least the floor the guard names: ' + found.size + ' >= ' + floor[1]);

// 3. and the rule is written down where the next lane will read it.
const doc = read('docs/guard-discipline.md');
assert.match(doc, /## 80\. A guard reads the shape of the code, not a minified line/,
  'guard-discipline.md carries section 80');
assert.match(doc, /never a whole source line or a minified snippet/,
  'and it says what a guard may name instead');

console.log('OK - the two guards read the shape they need, the downloader premise matches the page, and the rule is written down');
