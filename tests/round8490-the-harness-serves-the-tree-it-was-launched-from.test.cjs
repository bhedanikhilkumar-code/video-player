// Round 8490 (worker 4), tooling: the browser harness serves the tree it was launched from, not the tree its own file
// lives in.
//
// A lane ran a probe from a worktree at an older commit to compare against the old tree and got an identical result.
// The old tree's bundle has no `lpNothing9809` and no "Nothing to copy yet." string, so the probe could not have been
// running it: the harness had served the current code both times, because it resolved its root from __dirname. Every
// old-tree comparison made tonight went through that same line.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const harness = path.join(root, 'tests', 'round538-harness.cjs');

// A directory that is an app tree: an index.html, and whatever else the harness serves.
const tree = (marker) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round8490-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>' + marker + '</title>');
  return dir;
};
const resolve = (cwd, env) => spawnSync('node', ['-e',
  'const h=require(' + JSON.stringify(harness) + ');console.log("SERVES="+h.harnessRoot());'],
  { cwd, encoding: 'utf8', env: Object.assign({}, process.env, env || {}) });

// The launch directory is what gets served, even though the harness file lives somewhere else entirely.
const other = tree('the old tree');
const from = resolve(other);
assert.equal(from.status, 0, 'the resolver runs from another tree: ' + from.stderr);
assert.match(from.stdout, new RegExp('SERVES=' + other.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  'it serves the directory it was launched from, not the one its file lives in: ' + from.stdout);
assert.match(from.stdout, /serving the launch directory/, 'and says so out loud, so a log shows which tree was measured');
assert.ok(!from.stdout.includes('SERVES=' + root), 'the harness tree is never what a launch from elsewhere gets: ' + from.stdout);

// VP_TEST_ROOT overrides it, for a caller that runs from somewhere that is not a tree at all.
const third = tree('the named tree');
const named = resolve(os.tmpdir(), { VP_TEST_ROOT: third });
assert.match(named.stdout, new RegExp('SERVES=' + third.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  'VP_TEST_ROOT names the tree to serve: ' + named.stdout);

// And a launch directory that is not an app tree fails loudly instead of quietly serving the harness's own tree.
const nowhere = fs.mkdtempSync(path.join(os.tmpdir(), 'round8490-empty-'));
const bad = resolve(nowhere);
assert.notEqual(bad.status, 0, 'a directory with no index.html is refused: ' + bad.stdout);
assert.match(bad.stderr + bad.stdout, /has no index\.html/, 'and says what is missing: ' + bad.stderr);
assert.match(bad.stderr + bad.stdout, /VP_TEST_ROOT/, 'and names the way to point it at the right tree');

// The old line is gone: nothing resolves the served root from __dirname any more.
const source = fs.readFileSync(harness, 'utf8');
assert.ok(!/const root=path\.resolve\(__dirname/.test(source), 'the __dirname root is gone from the harness');
console.log('round8490: the harness serves the launch directory, names it, and refuses a directory that is not a tree');
