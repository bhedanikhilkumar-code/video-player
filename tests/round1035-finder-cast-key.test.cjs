const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Cast key", "cast key backtick shortcut screen tv chromecast send video local file", "#sc40"]'));assert.ok(src.includes('id="sc40"'));
console.log('PASS the feature finder points Cast key at the sc40 row');
