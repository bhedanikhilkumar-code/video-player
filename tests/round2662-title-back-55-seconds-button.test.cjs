const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 55 seconds button": ["पीछे 55 सेकंड बटन", "55 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 55 seconds button has Hindi and Gujarati names');
