// GUARD-BUDGET: 30 s
// Round 155xx (w13), from main and w5's 16008: a module that copies package.json was refused before the rewrite that strips the copy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

const refuse = src.indexOf('_pkg_whole = package_json_wholefile_in_module(patches)');
assert.ok(refuse > 0, 'the refusal for a copied package.json must still exist');
const normalise = src.lastIndexOf('patches = [package_json_declared_not_copied(p) for p in (patches or []) if p] or patches', refuse);
assert.ok(normalise > 0 && normalise < refuse,
  'the module must be rewritten so package.json is declared and not copied BEFORE the refusal asks whether it copies it');
console.log('ok - the module is normalised before it is refused');
