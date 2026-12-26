const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Ninety percent button", "jump to 90 percent button nine tenths seek near end local file", "#lpNinetyPctBtn"]'));assert.ok(src.includes('id="lpNinetyPctBtn"'));
console.log('PASS the feature finder points Ninety percent button at the lpNinetyPctBtn row');
