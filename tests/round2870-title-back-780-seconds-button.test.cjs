const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 780 seconds button": ["पीछे 780 सेकंड बटन", "780 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 780 seconds button has Hindi and Gujarati names');
