const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 3 seconds button": ["पीछे 3 सेकंड बटन", "3 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 3 seconds button has Hindi and Gujarati names');
