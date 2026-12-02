const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 55 seconds button": ["पीछे 55 सेकंड बटन", "55 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 55 seconds button has Hindi and Gujarati names');
