// GUARD-BUDGET: 30 s
// Round 153xx (w13), from main and w9's measurement: the CI "Landing guards" job must tell the corpse trees where playwright is.
//
// The job installs the devDependencies, and then the guards it runs build corpse trees with no node_modules - so land.py cannot
// resolve playwright and the guard aborts with "playwright is not loadable ... Looked in: /tmp/corpse-XXXX/work/node_modules". The
// job is red for the harness's reason, not the guard's.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const yml = fs.readFileSync(path.join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
const start = yml.indexOf('Landing guards');
assert.ok(start > 0, 'the Landing guards job must exist in .github/workflows/ci.yml');
const job = yml.slice(start, yml.indexOf('\n  static:', start) > start ? yml.indexOf('\n  static:', start) : start + 4000);
assert.match(job, /VP_NODE_PATH: \$\{\{ github\.workspace \}\}\/node_modules/,
  'the job must set VP_NODE_PATH to the checkout node_modules, because the guards it runs build corpse trees that have none and '
  + 'land.py then cannot resolve playwright: ' + job.slice(0, 600));

console.log('ok - the Landing guards job tells the corpse trees where playwright is');
