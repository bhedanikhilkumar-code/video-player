const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Near end button": ["अंत के पास जाएँ बटन", "અંત પાસે જાઓ બટન"]'));
console.log('PASS Near end button has Hindi and Gujarati names');
