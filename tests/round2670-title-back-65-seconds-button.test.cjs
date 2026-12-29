const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 65 seconds button": ["पीछे 65 सेकंड बटन", "65 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 65 seconds button has Hindi and Gujarati names');
