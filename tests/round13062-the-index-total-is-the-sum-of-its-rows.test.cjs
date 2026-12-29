// Round NNNNN (w19): the lane-notes index states a total its own check produces.
//
// The index closed with "1512 sections in all, which is the sum of the rows ... `grep -c '^## ' docs/lane-notes/*.md`
// rechecks every row at once". The sentence claims a check that does not produce the number it states: the grep counts
// headings per file, the stated total was neither that sum nor the sum of the rows, and a reader trusts the line
// precisely because it says it was checked. The guard asserts the property, not the wording: whatever number the index
// states for its total must be the sum of the rows in its own table.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = path.join(__dirname, '..', 'docs', 'lane-notes.md');
const text = fs.readFileSync(file, 'utf8');

const rows = [...text.matchAll(/^\| \[([a-z0-9.-]+\.md)\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm)];
assert.ok(rows.length > 10, 'the index lists its lanes as a table: ' + rows.length + ' rows');
const sum = rows.reduce((n, r) => n + Number(r[2]), 0);

const stated = text.match(/sum to (\d[\d,]*) sections/i) || text.match(/(\d[\d,]*) sections in all/i);
assert.ok(stated, 'the index states a total for its rows: ' + JSON.stringify(text.slice(-700)));
const n = Number(String(stated[1]).replace(/,/g, ''));
assert.equal(n, sum, 'the total the index states is the sum of the rows it lists (' + sum + '), not another number: ' + n);
console.log('PASS the index total is the sum of its own rows (' + sum + ')');
