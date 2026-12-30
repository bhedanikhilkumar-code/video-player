const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('def the_landed_commit(sha, parents=None)'), 'the rule has a name');
assert.ok(src.includes("the_landed_commit(sha, parents), merge['sha']"), 'the LANDED line asks it with the merge parents');
assert.ok(src.includes("the_landed_commit(sha), merge_sha"), 'and the resume line asks it too');
const probe = [
 'import sys', "sys.path.insert(0, 'scripts')", 'import land',
 "assert land.the_landed_commit('old', ['base', 'carried']) == 'carried'",
 "assert land.the_landed_commit('old', ['base']) == 'old'",
 "assert land.the_landed_commit('old') == 'old'",
 "print('ok')"
].join('\n');
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the LANDED line names the merge parent');
