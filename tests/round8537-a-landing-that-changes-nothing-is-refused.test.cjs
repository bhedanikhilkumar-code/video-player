#!/usr/bin/env node
// Round 8537 (worker 4, from worker 6). A lane ran `reset --hard` between generating its patch and calling land, so the
// patch applied to nothing, the merge committed an empty tree, and it passed the gate, the smoke and the merge. It looked
// landed, and the lane only caught it by grepping main for the content.
//
// A landing that changes nothing is either a bug in the prep or a round that did not happen, and both deserve a refusal
// rather than a merge commit. The commit's tree is compared with the base's before the pull request exists.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

assert.equal(py('land.trees_equal("abc123", "abc123")'), true, 'the same tree twice is a landing that changes nothing');
assert.equal(py('land.trees_equal("abc123", "def456")'), false, 'a different tree is a landing');
assert.equal(py('land.trees_equal("", "def456")'), false, 'and a missing base tree is not read as equal');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(src, /the landing changes nothing: the commit %s has the same tree as the base/, 'the refusal says what happened');
const checkAt = src.indexOf('trees_equal(base_tree, commit_info');
const prAt = src.indexOf("api('POST', '/repos/%s/pulls' % REPO,");
assert.ok(checkAt > 0, 'the tree check is in the landing path');
assert.ok(checkAt < prAt, 'and it runs before the pull request is created');

console.log('round8537: a landing whose commit has the base tree is refused, before any pull request exists');
