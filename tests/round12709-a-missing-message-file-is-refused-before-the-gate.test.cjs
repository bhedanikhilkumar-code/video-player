// A landing with a missing message file must be refused before the gate, not at the commit.
//
// Round N (worker 4), from main and w12's attempt: the message, title and body files were read only at commit time, so a
// round whose message file was never written passed the gate, ran its own test, took the lock, and then died at the commit
// with nothing landed - the work done and the failure at the last moment it could arrive. The files are checked before the
// gate now, and this drives the real command line to prove it: the refusal comes first, names the path, and the gate never
// runs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'msgcheck-'));
const title = path.join(tmp, 'title.txt');
const body = path.join(tmp, 'body.txt');
fs.writeFileSync(title, 'A round whose message file was never written\n');
fs.writeFileSync(body, 'Nothing here.\n');
const empty = path.join(tmp, 'empty.txt');
fs.writeFileSync(empty, '   \n');

function run(messageFile) {
  const r = spawnSync('python3', ['scripts/land.py',
    '--branch', 'w4/msgcheck-probe-never-lands',
    '--base', 'a'.repeat(40),
    '--message-file', messageFile,
    '--title-file', title,
    '--body-file', body,
    '--files', 'scripts/land.py',
    '--test', 'tests/round538-harness.cjs',
    '--no-prep',
    '--no-watch',
  ], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
  return { status: r.status, text: (r.stdout || '') + (r.stderr || '') };
}

const missing = path.join(tmp, 'never-written.txt');
const absent = run(missing);
assert.notEqual(absent.status, 0, 'a landing whose message file does not exist is refused: ' + absent.text.slice(0, 300));
// The path is the assertion that matters: on the tree before this round the call is refused for a different reason (the
// wall budget) and never mentions the file, which is exactly the failure this round removes.
assert.ok(absent.text.includes(missing), 'the refusal names the path it could not read: ' + absent.text.slice(0, 300));
assert.match(absent.text, /--message-file/, 'and the flag: ' + absent.text.slice(0, 300));
assert.doesNotMatch(absent.text, /gate (passed|OK)|running the gate|guard\(s\) name a file/,
  'and it comes before the gate runs, so nothing was measured on a round that could not commit: ' + absent.text.slice(0, 400));

// The lock half, added after w3 lost a round to a zero-byte file: a round that could not commit must never hold the landing
// lock, because every other lane waits on it. The check sits before the lock in main(), and this proves it rather than
// assuming it.
assert.doesNotMatch(absent.text, /took the landing lock|landing lock is free|waiting for the lock/,
  'and it comes before the landing lock, so a round that could not commit never holds it: ' + absent.text.slice(0, 400));

const blank = run(empty);
assert.notEqual(blank.status, 0, 'a landing whose message file is empty is refused: ' + blank.text.slice(0, 300));
assert.match(blank.text, /is empty/, 'and says the file is empty rather than that it is missing: ' + blank.text.slice(0, 300));
assert.doesNotMatch(blank.text, /took the landing lock|landing lock is free|waiting for the lock/,
  'and a whitespace-only file is refused before the lock too: ' + blank.text.slice(0, 400));

console.log('PASS a missing or empty message file is refused before the gate, named by path');
