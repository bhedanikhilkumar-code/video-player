const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Pause near end button": ["अंत के पास रोकें बटन", "અંત પાસે રોકો બટન"]'));
console.log('PASS Pause near end button has Hindi and Gujarati names');
