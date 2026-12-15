const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 15 seconds button": ["पीछे 15 सेकंड बटन", "15 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 15 seconds button has Hindi and Gujarati names');
