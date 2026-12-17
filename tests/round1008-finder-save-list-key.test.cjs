const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Save list key", "save list key dollar shortcut picked files text file txt download keep names sizes local queue playlist", "#sc37"]'));assert.ok(src.includes('id="sc37"'));
console.log('PASS the feature finder points Save list key at the sc37 row');
