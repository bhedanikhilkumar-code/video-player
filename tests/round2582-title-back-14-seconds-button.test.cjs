const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 14 seconds button": ["पीछे 14 सेकंड बटन", "14 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 14 seconds button has Hindi and Gujarati names');
