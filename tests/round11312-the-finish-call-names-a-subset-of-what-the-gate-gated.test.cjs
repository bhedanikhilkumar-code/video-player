// Round 11312 (worker 4), from w9. --from-gate and --stack could not be used together: the stack gate records the union of
// both rounds' files plus rounds/NUMBERS.md, and the finish call names only what it is committing, so the exact list
// comparison refused every stacked round with "the gate saw a different --files". That left the direct --stack call in a
// quiet window as the only working path.
//
// The check exists so a finish call cannot name a file the gate never saw. A call naming a subset of what the gate gated is
// the normal stack case; a call naming anything the gate did not see is still refused, and the refusal names the file.
//
// Driven for real, both ways, against a report that lists two rounds' files plus the ledger row.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const zeros = '0'.repeat(40);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fromgate-'));
const report = path.join(dir, 'rep.json');
fs.writeFileSync(report, JSON.stringify({ files: ['docs/a.md', 'docs/b.md', 'rounds/NUMBERS.md'], branch: 'probe-from-gate', base: zeros }));
const run = (files) => spawnSync('python3', ['scripts/land.py', '--branch', 'probe-from-gate', '--base', zeros,
  '--message-file', '/dev/null', '--title-file', '/dev/null', '--body-file', '/dev/null',
  '--from-gate', report, '--files'].concat(files), { cwd: root, encoding: 'utf8', timeout: 30000,
  env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });

// 1. the stack case: a finish call naming its own round's files, which are a subset of what the gate gated
const subset = run(['docs/a.md', 'docs/b.md']);
assert.doesNotMatch(subset.stdout + subset.stderr, /gate saw a different/,
  'a subset of the gate\'s files is not refused: ' + subset.stdout + subset.stderr);

// 2. the case the check is for: a file the gate never saw
const unseen = run(['docs/a.md', 'docs/never-seen.md']);
assert.equal(unseen.status, 2, 'a file the gate never saw exits 2: ' + unseen.stdout + unseen.stderr);
assert.match(unseen.stdout + unseen.stderr, /gate saw a different/, 'and says the gate gated a different round: ' + unseen.stdout);
assert.match(unseen.stdout + unseen.stderr, /docs\/never-seen\.md/, 'and names the file that was not in the list: ' + unseen.stdout);

console.log('PASS a finish call may name a subset of what the gate gated, and a file the gate never saw is still refused by name');
