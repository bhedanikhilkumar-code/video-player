const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 9 seconds button": ["पीछे 9 सेकंड बटन", "9 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 9 seconds button has Hindi and Gujarati names');
