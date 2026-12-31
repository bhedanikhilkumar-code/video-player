const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 1800 seconds button": ["पीछे 1800 सेकंड बटन", "1800 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 1800 seconds button has Hindi and Gujarati names');
