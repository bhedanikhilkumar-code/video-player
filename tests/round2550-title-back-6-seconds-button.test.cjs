const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 6 seconds button": ["पीछे 6 सेकंड बटन", "6 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 6 seconds button has Hindi and Gujarati names');
