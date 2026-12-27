const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Slow replay button", "slow replay from start button 0.75x slower restart local file", "#lpSlowStartBtn"]'));assert.ok(src.includes('id="lpSlowStartBtn"'));
console.log('PASS the feature finder points Slow replay button at the lpSlowStartBtn row');
