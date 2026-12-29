// GUARD-BUDGET: 30 s
// Round 16230 (w13): measured over sixty-four landing logs, every landing gates once and none of the eight re-applies gated again - but the line
// the re-apply prints said "the gate is asked again before the commit".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(!src.includes('the gate is asked again before the commit'), 'the line must not promise a gate that is not run');
assert.ok(src.includes('the gate is not re-run - its checks are about the change'),
  'it says what happens: the round\u0027s own tests run again, the gate does not');
assert.ok(src.includes("so the round\\'s own tests run again '"), 'and whose tests they are');
console.log('ok - the line says the gate is not re-run');
