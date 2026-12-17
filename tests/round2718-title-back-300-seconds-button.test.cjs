const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 300 seconds button": ["पीछे 300 सेकंड बटन", "300 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 300 seconds button has Hindi and Gujarati names');
