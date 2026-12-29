const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 12 seconds button": ["पीछे 12 सेकंड बटन", "12 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 12 seconds button has Hindi and Gujarati names');
