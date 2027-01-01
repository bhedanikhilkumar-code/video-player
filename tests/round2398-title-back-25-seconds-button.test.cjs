const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 25 seconds button": ["पीछे 25 सेकंड बटन", "25 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 25 seconds button has Hindi and Gujarati names');
