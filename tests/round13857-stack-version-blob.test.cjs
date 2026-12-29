#!/usr/bin/env node
// GUARD-BUDGET: 25 s - one python load of the landed copy, three small calls; no browser, no page load, no landing.
// Round 13857 (w4), tooling: a stack commits the version this landing wrote, not the bytes from before it.
//
// 45b2b8b7: the landing printed "put 66.4.0 into package.json after the prep" and both commits and the merge carried 66.3.0,
// because a stack builds its commits from blobs captured right after each round's prep and the version is written after every
// prep has run. The assertion nobody had is the one this guard makes: the BLOB is refreshed, so the commit carries the write.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const LAND = path.join(root, 'scripts', 'land.py');

function py(script) {
  const f = path.join(os.tmpdir(), 'round' + process.pid + '-' + Math.random().toString(36).slice(2) + '.py');
  fs.writeFileSync(f, script);
  const r = spawnSync('python3', [f], { cwd: root, encoding: 'utf8' });
  fs.unlinkSync(f);
  assert.equal(r.status, 0, 'the landed land.py ran: ' + String((r.stderr || '') + (r.stdout || '')).slice(-500));
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

// 1. The stale blob is replaced with the bytes on disk, and the round that carries the file is the one named.
const refreshed = py(`
import sys, json, types, tempfile, os
sys.path.insert(0, 'scripts')
import land
tree = tempfile.mkdtemp()
open(os.path.join(tree, 'package.json'), 'wb').write(b'{"version": "66.4.0"}')
args = types.SimpleNamespace(
    rounds=[{'files': ['package.json', 'index.html']}, {'files': ['docs/x.md']}],
    round_blobs=[[('package.json', b'{"version": "66.3.0"}'), ('index.html', b'<html>')], [('docs/x.md', b'docs')]])
n = land.refresh_version_blob(args, tree, 'package.json')
print(json.dumps({
  'round': n,
  'r1': [{'p': p, 'b': b.decode()} for p, b in args.round_blobs[0]],
  'r2': [{'p': p, 'b': b.decode()} for p, b in args.round_blobs[1]],
}))
`);
assert.equal(refreshed.round, 1, 'the round that carries package.json is the one refreshed: ' + JSON.stringify(refreshed.round));
const pkg = refreshed.r1.find((x) => x.p === 'package.json');
assert.equal(pkg.b, '{"version": "66.4.0"}', 'the blob carries the bytes on disk, not the ones from before the write: ' + pkg.b);
const html = refreshed.r1.find((x) => x.p === 'index.html');
assert.equal(html.b, '<html>', 'a file this landing did not write keeps its own blob: ' + html.b);
assert.equal(refreshed.r2[0].b, 'docs', 'and the other round is untouched: ' + JSON.stringify(refreshed.r2));

// 2. A stack whose SECOND round carries the file is refreshed there - the code names the round, it does not assume round one.
const second = py(`
import sys, json, types, tempfile, os
sys.path.insert(0, 'scripts')
import land
tree = tempfile.mkdtemp()
open(os.path.join(tree, 'package.json'), 'wb').write(b'{"version": "66.4.0"}')
args = types.SimpleNamespace(
    rounds=[{'files': ['index.html']}, {'files': ['package.json']}],
    round_blobs=[[('index.html', b'<html>')], [('package.json', b'{"version": "66.3.0"}')]])
n = land.refresh_version_blob(args, tree, 'package.json')
print(json.dumps({'round': n, 'b': args.round_blobs[1][0][1].decode()}))
`);
assert.equal(second.round, 2, 'a round 2 that carries the file is the one refreshed: ' + JSON.stringify(second.round));
assert.equal(second.b, '{"version": "66.4.0"}', 'with the bytes on disk: ' + second.b);

// 3. The cases where nothing should move: a single round (no rounds, no blobs), and a version that was not written at all.
const quiet = py(`
import sys, json, types
sys.path.insert(0, 'scripts')
import land
single = types.SimpleNamespace(rounds=None, round_blobs=None)
stack = types.SimpleNamespace(rounds=[{'files': ['index.html']}], round_blobs=[[('index.html', b'<html>')]])
print(json.dumps({
  'single': land.refresh_version_blob(single, '.', 'package.json'),
  'no_version': land.refresh_version_blob(stack, '.', None),
  'not_carried': land.refresh_version_blob(stack, '.', 'package.json'),
  'blob': stack.round_blobs[0][0][1].decode(),
}))
`);
assert.equal(quiet.single, null, 'a single round has no stack blobs to refresh');
assert.equal(quiet.no_version, null, 'a landing that wrote no version refreshes nothing');
assert.equal(quiet.not_carried, null, 'and a stack that does not carry the file is left alone');
assert.equal(quiet.blob, '<html>', 'with its blob unchanged: ' + quiet.blob);

console.log('PASS the version blob a stack commits is the one the landing wrote');
