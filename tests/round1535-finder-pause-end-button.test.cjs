const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Pause near end button", "pause near the end button stop last second local file", "#lpPauseEndBtn"]'));assert.ok(src.includes('id="lpPauseEndBtn"'));
console.log('PASS the feature finder points Pause near end button at the lpPauseEndBtn row');
