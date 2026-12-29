const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 540 seconds button": ["पीछे 540 सेकंड बटन", "540 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 540 seconds button has Hindi and Gujarati names');
