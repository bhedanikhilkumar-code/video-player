const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 11 seconds button": ["पीछे 11 सेकंड बटन", "11 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 11 seconds button has Hindi and Gujarati names');
