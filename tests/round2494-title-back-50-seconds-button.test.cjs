const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 50 seconds button": ["पीछे 50 सेकंड बटन", "50 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 50 seconds button has Hindi and Gujarati names');
