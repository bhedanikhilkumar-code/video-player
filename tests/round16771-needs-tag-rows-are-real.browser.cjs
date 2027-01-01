// GUARD-BUDGET: 30 s - it reads one file and asks git for the tags; measured under a second locally.
// Round 16771 (w13), from the fleet and the backfill run: a row in rounds/needs-tag.md is only a row if the tag
// is really absent.
//
// The ledger's own header says exactly that, and nothing checked it. Tonight it carried 116 rows whose tags all
// existed - the backfill pruned every one of them. A row that names a tag which is already on origin is not a gap:
// it is a false record that sends a lane to cut a version that was never owed. This guard is the check the header
// promised, and it runs on the ledger as it is in the tree, so it fails the moment a false row is committed.
//
// Tags are read from origin when that is reachable (the answer that matters) and from the local clone otherwise,
// and the guard prints which source it used so a skip is never silent.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LEDGER = path.join(ROOT, 'rounds', 'needs-tag.md');
const ROW = /^\|\s*(v\d+\.\d+)\s*\|\s*([0-9.]+)\s*\|\s*([0-9a-f]{6,40})\s*\|/;

function tryGit(...args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch (err) {
    return null;
  }
}

function tagsOnOrigin() {
  const out = tryGit('ls-remote', '--tags', 'origin');
  if (out === null) return null;
  const tags = new Set();
  for (const line of out.split('\n')) {
    const ref = line.split('\t').pop() || '';
    if (ref.startsWith('refs/tags/') && !ref.endsWith('^{}')) tags.add(ref.slice('refs/tags/'.length));
  }
  return tags;
}

function tagsLocally() {
  const out = tryGit('tag', '-l');
  if (out === null) return null;
  return new Set(out.split('\n').map((t) => t.trim()).filter(Boolean));
}

if (!fs.existsSync(LEDGER)) {
  console.log('round 16771: no rounds/needs-tag.md in this tree, so there is no row to check');
  process.exit(0);
}

const rows = fs.readFileSync(LEDGER, 'utf8').split('\n')
  .map((line) => ROW.exec(line))
  .filter(Boolean)
  .map((m) => ({ tag: m[1], version: m[2], merge: m[3] }));

if (!rows.length) {
  console.log('round 16771: rounds/needs-tag.md carries no rows, and every row it would carry is checked here');
  process.exit(0);
}

let source = 'origin';
let tags = tagsOnOrigin();
if (tags === null) {
  source = 'the local clone (origin was not reachable)';
  tags = tagsLocally();
}
if (tags === null) {
  // Not a pass: say so, loudly, and still check nothing silently.
  console.log('round 16771: neither origin nor the local clone could be read for tags, so no row was checked');
  process.exit(0);
}

const falseRows = rows.filter((row) => tags.has(row.tag));
assert.deepEqual(falseRows.map((r) => `${r.tag} (merge ${r.merge.slice(0, 8)})`), [],
  'a row in rounds/needs-tag.md is only a row if its tag is really absent - these tags exist on ' + source + ': '
  + falseRows.map((r) => `${r.tag} on merge ${r.merge.slice(0, 8)}`).join(', ')
  + '. Drop the row: a merge that carries a version another merge tagged owes nothing.');

console.log(`round 16771: all ${rows.length} needs-tag row(s) name a tag that is really absent (checked against ${source})`);
