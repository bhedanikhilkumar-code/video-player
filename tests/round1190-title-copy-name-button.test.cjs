const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy name button": ["नाम कॉपी बटन", "નામ કૉપિ બટન"]'));
console.log('PASS Copy name button has Hindi and Gujarati names');
