const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 100 seconds button": ["पीछे 100 सेकंड बटन", "100 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 100 seconds button has Hindi and Gujarati names');
