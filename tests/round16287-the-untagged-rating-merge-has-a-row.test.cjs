// Round 16287 (w11): the untagged rating merge has its row in rounds/needs-tag.md.
//
// Round 16233 merged as 86e468fc carrying 207.7.0, and the tag v207.7 went to another merge (cc78a9af), so nothing
// names 207.7.0. rounds/needs-tag.md is where a merge with no tag of its own is recorded, and it had no row for it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = path.join(__dirname, '..', 'rounds', 'needs-tag.md');
const text = fs.readFileSync(file, 'utf8');
const rows = text.split('\n').filter((l) => l.trim().startsWith('|'));

const row = rows.find((l) => /\|\s*16233\s*\|\s*$/.test(l) || /\|\s*16233\s*\|/.test(l));
assert.ok(row, 'the rating merge has a row: ' + rows.filter((l) => /207\.7/.test(l)).join(' // '));
assert.ok(/\|\s*v207\.7\s*\|/.test(row), 'the row names the tag it owes: ' + row);
assert.ok(/\|\s*207\.7\.0\s*\|/.test(row), 'and the version: ' + row);
assert.ok(row.indexOf('86e468fc') !== -1, 'and the merge that carries it: ' + row);
assert.ok(/already points at cc78a9af/.test(row), 'and why no tag could be cut: ' + row);
