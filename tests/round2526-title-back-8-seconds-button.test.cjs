const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 8 seconds button": ["पीछे 8 सेकंड बटन", "8 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 8 seconds button has Hindi and Gujarati names');
