const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 50 seconds button": ["पीछे 50 सेकंड बटन", "50 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 50 seconds button has Hindi and Gujarati names');
