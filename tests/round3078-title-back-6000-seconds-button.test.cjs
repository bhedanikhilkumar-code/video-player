const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 6000 seconds button": ["पीछे 6000 सेकंड बटन", "6000 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 6000 seconds button has Hindi and Gujarati names');
