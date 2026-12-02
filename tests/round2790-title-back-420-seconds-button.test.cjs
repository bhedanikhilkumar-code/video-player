const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 420 seconds button": ["पीछे 420 सेकंड बटन", "420 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 420 seconds button has Hindi and Gujarati names');
