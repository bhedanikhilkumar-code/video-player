const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 120 seconds button": ["पीछे 120 सेकंड बटन", "120 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 120 seconds button has Hindi and Gujarati names');
