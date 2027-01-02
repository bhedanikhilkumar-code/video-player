const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 90 seconds button": ["पीछे 90 सेकंड बटन", "90 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 90 seconds button has Hindi and Gujarati names');
