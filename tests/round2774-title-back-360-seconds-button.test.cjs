const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 360 seconds button": ["पीछे 360 सेकंड बटन", "360 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 360 seconds button has Hindi and Gujarati names');
