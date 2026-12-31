const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Play from middle button", "play from the middle button halfway start local file", "#lpPlayMidBtn"]'));assert.ok(src.includes('id="lpPlayMidBtn"'));
console.log('PASS the feature finder points Play from middle button at the lpPlayMidBtn row');
