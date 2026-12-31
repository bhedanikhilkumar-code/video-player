// GUARD-NEEDS-LANDING: it reads the rounds' subjects from history, which a runner does not carry
// Round 11321 (worker 4), from main and w13. A round commit whose ledger copy lacks rows another lane had already added
// shows +0/-0 against its own parent, and the rows disappear in the merge - so a snapshot cannot prove the ledger complete.
// The merge subjects on main are the record of what landed; this asserts every round they name has a row.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const LEDGER = path.join(root, 'rounds', 'NUMBERS.md');
const SUBJECT = /Round (\d{4,6})(?:\s*\([^)]*\))?:/;

const subjects = execFileSync('git', ['log', 'origin/main', '--format=%s', '-n', '600'], { cwd: root, encoding: 'utf8' })
  .split('\n');
const landed = [];
for (const line of subjects) {
  const m = SUBJECT.exec(line);
  if (m && !landed.includes(m[1])) landed.push(m[1]);
}

const rows = new Set();
const days = [];
for (const line of fs.readFileSync(LEDGER, 'utf8').split('\n')) {
  if (!line.startsWith('|')) continue;
  const cells = line.split('|');
  if (cells.length >= 4 && /^\d+$/.test(cells[1].trim())) rows.add(cells[1].trim());
  const day = /\|\s*(\d{4}-\d{2}-\d{2})\s*\|/.exec(line);
  if (day) days.push(day[1]);
}
// The first day the ledger covers. A round that landed before the file existed is not a missing row, it predates the record;
// every round from that day on is a row the file promises. The boundary comes from the file itself, so it cannot drift from it.
const started = days.sort()[0];
const inScope = execFileSync('git', ['log', 'origin/main', '--format=%ct %s', '-n', '600'], { cwd: root, encoding: 'utf8' })
  .split('\n').filter(Boolean).map((line) => {
    const [ts, ...rest] = line.split(' ');
    const m = SUBJECT.exec(rest.join(' '));
    return m ? { number: m[1], day: new Date(Number(ts) * 1000 + 19800000).toISOString().slice(0, 10) } : null;
  }).filter((x) => x && x.day >= started);

assert.ok(started, 'the ledger names the first day it covers');
assert.ok(inScope.length > 20, 'the subjects were read at all: ' + inScope.length + ' rounds since ' + started);
assert.ok(rows.size > 50, 'the ledger was read at all: ' + rows.size + ' numbered rows');
const inScopeNumbers = [...new Set(inScope.map((x) => x.number))];
const missing = inScopeNumbers.filter((n) => !rows.has(n));
assert.deepEqual(missing, [], 'every round that landed on or after ' + started + ' has a row; missing: ' + missing.join(', '));
console.log('PASS every one of ' + inScopeNumbers.length + ' rounds that landed since ' + started + ' has a row (' + rows.size + ' rows)');
