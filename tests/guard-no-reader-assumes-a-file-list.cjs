// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main: no reader of the file list may assume it is there.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

for (const bad of [
  "', '.join(args.files))",
  'len(args.files),',
  'set(args.files + args.delete)',
  'args.files + args.delete +',
  'sorted(set(args.files + args.delete))',
]) {
  assert.ok(!src.includes(bad), 'no reader of the file list may assume it is there: ' + bad);
}
assert.ok(src.includes('len(args.files or ())'), 'and the readers that measure it must say or ()');
console.log('ok - no reader assumes a file list');
