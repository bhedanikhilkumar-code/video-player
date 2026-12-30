const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('def keeps_its_pull_request('), 'a re-applied round keeps its pull request');
assert.ok(src.includes("if not args.prep else") && src.includes('its re-apply budget is spent'),
  'the refusal says whether a prep was given');
const probe = String.raw`
import sys
sys.path.insert(0, 'scripts')
import land
assert land.keeps_its_pull_request({'mergeable_state': 'dirty'}, True) is True, 'a dirty PR with a prep is kept'
assert land.keeps_its_pull_request({'mergeable_state': 'dirty'}, False) is False, 'without a prep it is closed as before'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
assert.match(out, /ok/, out);
console.log('ok - a round keeps its pull request and the refusal stops lying about the prep');
