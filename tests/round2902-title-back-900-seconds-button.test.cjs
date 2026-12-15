const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 900 seconds button": ["पीछे 900 सेकंड बटन", "900 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 900 seconds button has Hindi and Gujarati names');
