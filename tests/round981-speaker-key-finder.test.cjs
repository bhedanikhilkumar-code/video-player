const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/\["Speaker key", "[^"]*bluetooth[^"]*", "#sc34"\]/);assert.ok(src.includes('id="sc34"'));
console.log('PASS the feature finder points Speaker key at the sc34 row');
