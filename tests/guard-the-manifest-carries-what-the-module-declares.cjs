// GUARD-BUDGET: 30 s
// Round 153xx (w13), from main, w21's 432 and my own 15341/15358/15363: the manifest carries package.json when the module declares it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const at = src.indexOf("declared_missing_sentence(_missing_from_manifest, args.patch, 'the manifest this landing would commit')");
assert.ok(at > 0, 'the manifest check must still exist in scripts/land.py');
const before = src.slice(Math.max(0, at - 2200), at);
assert.match(before, /'package\.json' in \[str\(p\) for p in \(_declared or \(\)\)\]/,
  'the manifest must take package.json when the module declares it: the landing wrote the version line into that file, and the '
  + 'file list comes from the prep, which never names it');
assert.match(before, /args\.files = list\(args\.files or \(\)\) \+ \['package\.json'\]/,
  'and it must join the list the commit is built from');
assert.match(before, /os\.path\.exists\(os\.path\.join\(root, 'package\.json'\)\)/,
  'only when the tree really has it');

console.log('ok - the manifest carries package.json when the module declares it');
