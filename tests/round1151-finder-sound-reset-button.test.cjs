const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Reset sound button", "reset sound button volume boost balance equalizer normal default back local file", "#lpSoundResetBtn"]'));assert.ok(src.includes('id="lpSoundResetBtn"'));
console.log('PASS the feature finder points Reset sound button at the lpSoundResetBtn row');
