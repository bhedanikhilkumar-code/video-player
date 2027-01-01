const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/\["Sort keys", "[^"]*playlist[^"]*", "#sc36"\]/);assert.ok(src.includes('id="sc36"'));
console.log('PASS the feature finder points Sort keys at the sc36 row');
