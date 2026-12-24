// Round 13788 (w15, notes): the lane note carries the boot-cost table, and the index row counts the note's sections.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const note = fs.readFileSync(path.join(root, 'docs/lane-notes/w15.md'), 'utf8');
const index = fs.readFileSync(path.join(root, 'docs/lane-notes.md'), 'utf8');
const start = note.indexOf('## Where the boot');
assert.ok(start >= 0, 'the lane note has no section on where the boot\'s style cost goes');
const section = note.slice(start);
for (const row of ['| empty | 199 | 1,425 |', '| history 200 only | 422 | 3,585 |', '| favourites 60 only | 338 | 2,518 |', '| all four (200/60/40/10) | 427 | 5,817 |']) {
  assert.ok(section.indexOf(row) >= 0, 'the table is missing its row: ' + row);
}
for (const line of ['270 recalcs and 3,937 ms', 'about 950 ms back on the full library', '1,675 ms on 8,668 elements', '## Two axes closed on this page', '184 elements of 5,487', 'large rather than fat', 'both failed to separate a state rule from a dead']) {
  assert.ok(section.indexOf(line) >= 0, 'the section is missing the sentence with ' + line);
}
const count = note.split('\n').filter((l) => l.startsWith('## ')).length;
const m = index.match(/\[w15\.md\]\(lane-notes\/w15\.md\) \| (\d+) \|/);
assert.ok(m, 'the lane index has no row for w15.md');
assert.equal(Number(m[1]), count, 'the index says ' + m[1] + ' sections and the note has ' + count);
console.log('PASS round13788: the lane note carries the boot-cost table (' + count + ' sections) and the index counts them');
