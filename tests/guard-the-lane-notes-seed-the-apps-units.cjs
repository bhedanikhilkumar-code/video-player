// Round NNNNN (w3-storage): the lane notes say to seed the app's units, and the index keeps counting.
//
// A probe seeded the recent-files store with t in milliseconds while the app writes seconds. The cleaner sorts by t, so
// the row the probe added - written by the app, in seconds - looked like the oldest and was the first dropped, and the
// probe was reported as "the recent list stops recording new files at its cap". It was the seed, not the app.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const notes = fs.readFileSync(path.join(root, 'docs', 'lane-notes', 'w3.md'), 'utf8');

const HEADING = "## Seed the app's units, not your own";
assert.ok(notes.includes(HEADING), 'the lane notes carry the section: ' + HEADING);
const body = notes.slice(notes.indexOf(HEADING)).split(/\n## /)[0];
assert.match(body, /milliseconds/i, 'the section names the unit the seed used');
assert.match(body, /the new\s+play is in the store: no/, 'it keeps the measurement that looked like a defect');
assert.match(body, /the new\s+play is in the store: yes/, 'and the measurement that showed it was the seed');
assert.match(body, /check the unit against the app's own writer/i, 'and the rule a harness takes from it');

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

console.log("PASS the lane notes say to seed the app's units, and the index row counts its file (" + count + ' sections)');
