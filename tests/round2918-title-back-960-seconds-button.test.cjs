const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 960 seconds button": ["पीछे 960 सेकंड बटन", "960 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 960 seconds button has Hindi and Gujarati names');
