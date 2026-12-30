// Run with: node tests/round13163-post-items.test.cjs
//
// Round 13163 (downloader lane). The server's own test is tests/post_items_test.py, a Python unittest - the language the
// server is written in. A landing runs its --test files with node, so this wrapper runs that file with python3 and holds
// its verdict, and says so plainly when the server's dependencies are not installed in the box it is running in: the CI
// python job installs them and runs the same file directly.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const py = spawnSync('python3', ['-c', 'import flask, yt_dlp'], { cwd: root, encoding: 'utf8' });
if (py.error || py.status !== 0) {
  const why = (py.error && py.error.message) || (py.stderr || '').trim().split('\n').pop() || 'python3 is not here';
  console.log('SKIP round13163: the server\'s dependencies are not installed in this box (' + why + '). The CI python job ' +
    'installs server/requirements.txt and runs tests/post_items_test.py itself, so the guard still runs there.');
  process.exit(0);
}

const run = spawnSync('python3', ['-m', 'unittest', 'tests.post_items_test', '-v'], { cwd: root, encoding: 'utf8' });
const out = (run.stdout || '') + (run.stderr || '');
const last = out.trim().split('\n').filter(Boolean).slice(-3).join(' | ');
assert.equal(run.status, 0, 'the server test passes: ' + last);
assert.match(out, /Ran 7 tests/, 'all seven cases ran: ' + last);
assert.match(out, /^OK/m, 'and none of them failed: ' + last);
console.log('round13163: a post with several items reports every item, and downloads the one that was picked');
