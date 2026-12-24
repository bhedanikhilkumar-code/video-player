const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 80 seconds button": ["पीछे 80 सेकंड बटन", "80 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 80 seconds button has Hindi and Gujarati names');
