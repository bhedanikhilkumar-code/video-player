const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Quarter button", "jump to a quarter button 25 percent seek local file", "#lpQuarterBtn"]'));assert.ok(src.includes('id="lpQuarterBtn"'));
console.log('PASS the feature finder points Quarter button at the lpQuarterBtn row');
