const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Equalizer flat key", "equalizer flat key f2 shortcut eq reset default bass vocal treble sound local file", "#sc47"]'));assert.ok(src.includes('id="sc47"'));
console.log('PASS the feature finder points Equalizer flat key at the sc47 row');
