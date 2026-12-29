// Round 8688: the last line of a guard that dies in node's module loader is "Node.js v22.23.5", which names neither the module nor
// the path - so a sweep that died "with no cause" was reporting the wrong line, not hiding one. The cause is now the most specific
// error line, kept beside the last line rather than replacing it, because for an assertion failure the last line is the useful one.
// This builds a throwaway tree with one guard that requires a module that does not exist and reads what the sweep says about it.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {spawnSync} = require('child_process');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sweepcause-'));
fs.mkdirSync(path.join(root, 'tests'));
fs.writeFileSync(path.join(root, 'tests', 'probe-broken.test.cjs'), "require('module-that-does-not-exist-xyz');\n");

// The sweep exits 1 when a guard is red, which is the point of this test - spawnSync, not execFileSync, or the throw hides the JSON.
const r = spawnSync('python3', ['scripts/sweep-guards.py', '--root', root, '--no-browser', '--json', '--limit', '3', '--timeout', '20'],
  {cwd: process.cwd(), encoding: 'utf8'});
assert.strictEqual(r.status, 1, 'a red guard should make the sweep exit 1, not ' + r.status);
const out = r.stdout;
const d = JSON.parse(out.trim().split('\n').slice(-1)[0].startsWith('{') ? out : out);

assert.strictEqual(d.red.length, 1, 'the broken guard was not reported red');
const row = d.red[0];
assert.ok(/Cannot find module 'module-that-does-not-exist-xyz'/.test(row.cause), 'the cause does not name the module: ' + JSON.stringify(row.cause));
assert.ok(/Node\.js v/.test(row.last_line), 'the last line changed shape, which would hide an assertion failure: ' + JSON.stringify(row.last_line));
console.log('PASS the red names the module: ' + row.cause);
console.log('PASS the last line is still the last line: ' + row.last_line);
