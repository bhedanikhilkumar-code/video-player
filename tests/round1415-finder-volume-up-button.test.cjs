const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Volume up button", "volume up a little button louder 10 percent local file", "#lpVolUpBtn"]'));assert.ok(src.includes('id="lpVolUpBtn"'));
console.log('PASS the feature finder points Volume up button at the lpVolUpBtn row');
