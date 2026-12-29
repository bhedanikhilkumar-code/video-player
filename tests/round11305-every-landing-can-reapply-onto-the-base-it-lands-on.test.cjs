// Round 11305 (worker 4), from main. The tip moves every three minutes - 23 merges in 90 minutes, median gap 179 s - and a
// landing holds the lock for 100-160 s, so a base computed before the lock is stale by the time the round lands. Only a
// bundle round had to say how it re-applies itself; a tracked-only round could pass no --prep at all, then be refused when
// the base moved and re-tried, which is the refusal w5 paid twice and I paid once tonight.
//
// Every landing that commits a file says now how it re-applies, with --no-prep as the one-word escape. Driven for real:
// a tracked-only round with no --prep is refused before anything is committed, and the same round with --no-prep gets past
// the check and fails later for its own reason.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const zeros = '0'.repeat(40);
// Round TBD (w4): the three message files used to be /dev/null here, which was a shortcut that worked only while land.py
// read them at commit time. Round 12709 refuses an empty message file before the gate, so the shortcut made this guard
// fail on the message file instead of reaching the --prep check it is about. Real files, so the check under test is the
// first thing that fires.
const words = fs.mkdtempSync(path.join(os.tmpdir(), 'round11305-'));
const msg = path.join(words, 'message.txt');
const ttl = path.join(words, 'title.txt');
const bod = path.join(words, 'body.txt');
fs.writeFileSync(msg, 'Round 11305: every landing that commits a file says how it re-applies\n\nA probe for the --prep check.\n');
fs.writeFileSync(ttl, 'Round 11305: every landing that commits a file says how it re-applies\n');
fs.writeFileSync(bod, 'A probe for the --prep check.\n');
const run = (extra) => spawnSync('python3', ['scripts/land.py', '--branch', 'probe-tracked-only', '--base', zeros,
  '--message-file', msg, '--title-file', ttl, '--body-file', bod,
  '--files', 'docs/lane-notes/w4.md', '--repo-dir', root].concat(extra),
  { cwd: root, encoding: 'utf8', timeout: 30000, env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });

const refused = run([]);
assert.equal(refused.status, 2, 'a tracked-only landing with no --prep exits 2: ' + refused.stdout + refused.stderr);
assert.match(refused.stdout + refused.stderr, /must pass --prep/, 'and says what is missing: ' + refused.stdout);
assert.match(refused.stdout + refused.stderr, /--no-prep/, 'and names the escape: ' + refused.stdout);
assert.match(refused.stdout + refused.stderr, /Nothing was committed/, 'and says nothing was committed: ' + refused.stdout);
assert.match(refused.stdout + refused.stderr, /docs\/lane-notes\/w4\.md/, 'and names the file it is asking about: ' + refused.stdout);

const escaped = run(['--no-prep']);
assert.ok(!/must pass --prep/.test(escaped.stdout + escaped.stderr),
  '--no-prep is not refused by the check: ' + escaped.stdout + escaped.stderr);

console.log('PASS every landing that commits a file says how it re-applies, and --no-prep is the escape');
