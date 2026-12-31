// Round 15507 (w19): a ledger row that names a round names its number once.
//
// The row for 15468 read "Round 15468 19 (w19): ..." - a stray number from the title file - and release-notes.py quotes
// the row verbatim into a GitHub Release, so the junk would have shipped on the Releases page. Rows written before the
// "Round N" convention are left alone; this holds the rows that do follow it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LEDGER = path.join(ROOT, 'rounds', 'NUMBERS.md');

function rows() {
  const out = [];
  for (const line of fs.readFileSync(LEDGER, 'utf8').split('\n')) {
    if (!line.startsWith('|')) continue;
    const cells = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (cells.length < 4 || !/^\d+$/.test(cells[0])) continue;
    out.push({ number: cells[0], title: cells[3], line });
  }
  return out;
}

test('no row that follows the "Round N" convention carries a second number after it', () => {
  const bad = [];
  for (const row of rows()) {
    if (!row.title.startsWith('Round ' + row.number)) continue;
    const rest = row.title.slice(('Round ' + row.number).length);
    // round 15507 repaired by w17: a title that continues with a space and a word is the row naming itself, not a second
    // number - fifteen rows read "Round 16591 the Save all to Watch later Undo ..." and were never junk. A number right
    // after the round number is still the stray-number case this guard was written for.
    if (rest === '' || rest.startsWith(' (') || rest.startsWith(':') || /^ [^\d\s]/.test(rest)) continue;
    bad.push(row.line.slice(0, 160));
  }
  assert.deepEqual(bad, [], 'a row that names its round once, then its lane and its title: ' + bad.join(' / '));
});

test('the row for 15468 is the corrected one', () => {
  const row = rows().find((r) => r.number === '15468');
  assert.ok(row, 'the ledger still carries the row for 15468');
  assert.ok(row.title.startsWith('Round 15468 (w19):'), 'and its title names the round and the lane with no stray number: ' + row.title);
});
