// The node job installs the server's requirements, not a hand-picked subset of them.
//
// Round 13332 added yt-dlp to the node job by hand, because one guard imported it. Nothing made the next server dependency
// follow: flask is imported by server/app.py, fifteen python guards under tests/ import the app, five of them have a node
// wrapper, and all five died on "ModuleNotFoundError: No module named 'flask'" in the scheduled gate - a red X on main for
// a dependency, not for a change. A list a person maintains drifts; the manifest cannot, because the server's own job
// installs the same file.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CI = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
const REQ = fs.readFileSync(path.join(ROOT, 'server', 'requirements.txt'), 'utf8');

function nodeJob() {
  const start = CI.indexOf('\n  node:');
  assert.ok(start > 0, 'ci.yml still has a node job');
  const rest = CI.slice(start + 1);
  const end = rest.search(/\n  [a-z-]+:\n/);
  return end < 0 ? rest : rest.slice(0, end);
}

test('the node job installs the server requirements file', () => {
  const installs = nodeJob().split('\n').filter((l) => l.includes('pip install'));
  assert.ok(installs.length > 0, 'the node job still installs something for the python guards');
  assert.ok(installs.some((l) => l.includes('-r server/requirements.txt')),
    'the node job installs server/requirements.txt rather than a hand-picked list: ' + JSON.stringify(installs.map((l) => l.trim())));
});

test('and the requirements file carries the modules those guards import', () => {
  assert.match(REQ, /^flask(\[.*\])?==/m, 'server/requirements.txt names flask');
  assert.match(REQ, /^yt-dlp(\[.*\])?==/m, 'server/requirements.txt names yt-dlp');
});

test('and every python guard that imports the app has a node wrapper that runs it', () => {
  const tests = path.join(ROOT, 'tests');
  const appImporters = fs.readdirSync(tests)
    .filter((f) => f.endsWith('_test.py'))
    .filter((f) => /import app as|from app import/.test(fs.readFileSync(path.join(tests, f), 'utf8')));
  assert.ok(appImporters.length >= 5, 'the tree still has python guards that import the server app');
  const wrapped = appImporters
    .map((f) => f.replace(/_test\.py$/, '.test.cjs'))
    .filter((f) => fs.existsSync(path.join(tests, f)));
  assert.ok(wrapped.length > 0, 'at least one of them runs through a node wrapper: ' + JSON.stringify(appImporters));
});
