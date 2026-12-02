const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 22 seconds button": ["पीछे 22 सेकंड बटन", "22 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 22 seconds button has Hindi and Gujarati names');
