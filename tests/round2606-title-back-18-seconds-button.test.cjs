const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 18 seconds button": ["पीछे 18 सेकंड बटन", "18 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 18 seconds button has Hindi and Gujarati names');
