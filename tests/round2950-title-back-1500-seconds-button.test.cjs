const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 1500 seconds button": ["पीछे 1500 सेकंड बटन", "1500 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 1500 seconds button has Hindi and Gujarati names');
