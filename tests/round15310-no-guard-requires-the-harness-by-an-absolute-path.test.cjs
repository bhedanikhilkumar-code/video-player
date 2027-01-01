// GUARD-BUDGET: 20 s
// Round @N@ (w12), from the changed-guards sweep of 2026-12-28: ten committed guards required tests/round538-harness.cjs
// by an absolute path into one box's clone (/home/sandbox/work/video-player), so on every other checkout they died in 0 s
// with MODULE_NOT_FOUND - green nowhere, red nowhere, and counted as guards. A guard that cannot load its harness is not a
// red guard and not a green one; it is not a guard at all.
//
// This one reads the tests directory as text: a guard's harness has to be required relatively, so the file it needs is the
// one beside it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = __dirname;
const offenders = [];
for (const name of fs.readdirSync(dir)) {
  if (!name.endsWith('.cjs') && !name.endsWith('.js')) continue;
  if (name === path.basename(__filename)) continue;
  const text = fs.readFileSync(path.join(dir, name), 'utf8');
  const hits = text.match(/require\((['"])(\/[^'"]+)\1\)/g) || [];
  for (const hit of hits) {
    if (hit.includes('round538-harness')) offenders.push(name + ' :: ' + hit);
  }
}
assert.deepEqual(offenders, [],
  'a guard has to require its harness by a path beside it, not by an absolute path into one clone: ' + offenders.join(', '));
console.log('ok - every guard requires its harness relatively (' + fs.readdirSync(dir).filter((n) => n.endsWith('.cjs')).length + ' files read)');
