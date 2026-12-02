const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 60 seconds button": ["पीछे 60 सेकंड बटन", "60 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 60 seconds button has Hindi and Gujarati names');
