const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 660 seconds button": ["पीछे 660 सेकंड बटन", "660 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 660 seconds button has Hindi and Gujarati names');
