// Round NNNNN (w19): every lane-notes row counts its own file, and every file has a row.
//
// The index's table had drifted: five files had no row at all and twelve of the twenty-four rows undercounted their own
// file, some by a factor of four, because a row stopped being raised when a section was appended. The guard counts the
// headings with the command the index names - `grep -c '^## ' <file>` - and requires the table to agree with it, and
// requires every file in the directory to be listed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'docs', 'lane-notes');
const text = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes.md'), 'utf8');
const rows = new Map([...text.matchAll(/^\| \[([a-z0-9.-]+\.md)\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm)]
  .map((m) => [m[1], Number(m[2])]));

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
const count = (f) => (fs.readFileSync(path.join(dir, f), 'utf8').match(/^## /gm) || []).length;

const missing = files.filter((f) => !rows.has(f));
assert.deepEqual(missing, [], 'every lane-notes file has a row in the index: ' + JSON.stringify(missing));

const wrong = files.filter((f) => rows.has(f) && rows.get(f) !== count(f))
  .map((f) => f + ': row ' + rows.get(f) + ', file ' + count(f));
assert.deepEqual(wrong, [], 'every row counts the `## ` headings in its own file: ' + JSON.stringify(wrong));

const stray = [...rows.keys()].filter((f) => !files.includes(f));
assert.deepEqual(stray, [], 'and the index lists no file that is not there: ' + JSON.stringify(stray));
console.log('PASS every lane-notes row counts its file, and every file has a row (' + files.length + ' files)');
