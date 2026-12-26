const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/\["Volume boost keys", "[^"]*louder[^"]*", "#sc35"\]/);assert.ok(src.includes('id="sc35"'));
console.log('PASS the feature finder points Volume boost keys at the sc35 row');
