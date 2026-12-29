const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 33 seconds button": ["पीछे 33 सेकंड बटन", "33 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 33 seconds button has Hindi and Gujarati names');
