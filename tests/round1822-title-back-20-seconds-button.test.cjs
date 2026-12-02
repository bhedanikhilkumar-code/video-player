const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 20 seconds button": ["पीछे 20 सेकंड बटन", "20 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 20 seconds button has Hindi and Gujarati names');
