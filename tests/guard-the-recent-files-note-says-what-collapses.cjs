// Round 16213 (w3-storage): the recent-files note says what collapses, and the index keeps counting.
//
// The lane spent a probe on this: five recent files were expected and one row came back, because the five fixtures were
// copies of one clip. The app keys a recent-files row by name, size and modified time and carries a fingerprint of the
// bytes in `pf`; same bytes, one row. A harness that wants five rows needs five files with different bytes. The note
// says that, with the measurement behind it, and this guard keeps the note and the index row honest.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const notesPath = path.join(root, 'docs', 'lane-notes', 'w3.md');
const notes = fs.readFileSync(notesPath, 'utf8');

const HEADING = '## Identical bytes look like one file';
assert.ok(notes.includes(HEADING), 'the lane notes carry the section: ' + HEADING);
const section = notes.slice(notes.indexOf(HEADING));
const body = section.split(/\n## /)[0];

assert.match(body, /fingerprint/i, 'the section says the row carries a fingerprint of the bytes');
assert.match(body, /three opens of one[\s\S]{0,80}left a\s+single row/i, 'it records the measurement that merged them');
assert.match(body, /five tone clips with distinct durations[\s\S]{0,80}left five rows/i, 'and the measurement that kept them apart');
assert.match(body, /distinct bytes, not distinct names/, 'and the rule a harness takes from it');

// the index row for this file still counts its own headings, and the sum line still adds the rows up
const index = fs.readFileSync(path.join(root, 'docs', 'lane-notes.md'), 'utf8');
const count = (notes.match(/^## /gm) || []).length;
const row = index.match(/^\| \[w3\.md\]\(lane-notes\/w3\.md\) \| (\d+) \|/m);
assert.ok(row, 'the index carries a row for w3.md');
assert.equal(Number(row[1]), count, 'the w3.md row counts the `## ` headings in the file (' + count + ')');
let total = 0;
for (const m of index.matchAll(/^\| \[[a-z0-9.-]+\.md\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm)) total += Number(m[1]);
const sum = index.match(/The rows above sum to (\d+) sections/);
assert.ok(sum, 'the index carries the sum line');
assert.equal(Number(sum[1]), total, 'the sum line adds the rows up (' + total + ')');

console.log('PASS the recent-files note says what collapses, and the index row counts its file (' + count + ' sections)');
