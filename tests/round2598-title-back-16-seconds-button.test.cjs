const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 16 seconds button": ["पीछे 16 सेकंड बटन", "16 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 16 seconds button has Hindi and Gujarati names');
