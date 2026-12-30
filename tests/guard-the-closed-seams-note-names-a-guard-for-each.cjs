// Round 16310 (w3-storage): the closed-seams note names a guard for each row, and every guard it names is in the tree.
//
// This lane keeps spending a probe on a seam it already measured. The note answers that with a table, and this guard
// keeps the table honest in the two ways it can rot: a row that names a guard the tree does not carry, and a row whose
// round number is not the round in the guard's own filename. It also re-checks that the index row counts this file's
// headings and the index sum adds the rows up, so appending a section cannot leave the index lying.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const notesPath = path.join(root, 'docs', 'lane-notes', 'w3.md');
const notes = fs.readFileSync(notesPath, 'utf8');

const HEADING = '## The seams this lane has closed, and the guard that holds each';
assert.ok(notes.includes(HEADING), 'the lane notes carry the section: ' + HEADING);
const section = notes.slice(notes.indexOf(HEADING)).split(/\n## /)[0];

assert.match(section, /\| Seam \| What was measured \| The guard that holds it \| Round \|/,
  'the section carries the four-column table');
assert.match(section, /Measured 2026-12-30 on bb758f365/, 'a row says the tip and the day it was measured on');
assert.match(section, /not\*\* held by a guard yet/, 'the section says which seams have no guard, so a reader knows the difference');

const rows = section.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| ---') && !l.startsWith('| Seam'));
assert.ok(rows.length >= 6, 'the table carries at least six rows (' + rows.length + ')');

for (const row of rows) {
  const cells = row.split('|').map((c) => c.trim()).filter((c) => c.length);
  assert.equal(cells.length, 4, 'every row carries four cells: ' + row.slice(0, 60));
  const [, , guardCell, roundCell] = cells;
  const guardPath = (guardCell.match(/`(tests\/[^`]+)`/) || [])[1];
  assert.ok(guardPath, 'the row names a guard path in backticks: ' + row.slice(0, 60));
  assert.ok(fs.existsSync(path.join(root, guardPath)), 'the guard the row names is in the tree: ' + guardPath);
  const fileRound = (path.basename(guardPath).match(/^round(\d+)-/) || [])[1];
  assert.ok(fileRound, 'the guard file carries its round in its name: ' + guardPath);
  assert.equal(roundCell, fileRound, 'the Round column is the round in the guard name (' + fileRound + '): ' + row.slice(0, 60));
}

// the unit trap is its own note, with the measurement behind it
assert.match(section, /### The unit trap/, 'the unit trap has its own heading');
assert.match(section, /`ts` is \*\*milliseconds\*\*/, 'the note says which store keeps milliseconds');
assert.match(section, /`t` is\s+\*\*seconds\*\*/, 'and which one keeps seconds');
assert.match(section, /\(20796 days\)[\s\S]{0,200}\(1 day\)/, 'and carries the measurement that caught it');

// the index row still counts this file's own headings, and the sum line still adds the rows up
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

console.log('PASS the closed-seams note names a guard for each row (' + rows.length + ' rows, ' + count + ' sections)');
