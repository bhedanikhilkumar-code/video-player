const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/\["File player keys", "[^"]*visualizer[^"]*", "#sc32"\]/);assert.ok(src.includes('id="sc32"'));
console.log('PASS the feature finder points File player keys at the sc32 row');
