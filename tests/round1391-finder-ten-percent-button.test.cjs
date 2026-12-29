const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Ten percent button", "jump to 10 percent button tenth seek local file", "#lpTenPctBtn"]'));assert.ok(src.includes('id="lpTenPctBtn"'));
console.log('PASS the feature finder points Ten percent button at the lpTenPctBtn row');
