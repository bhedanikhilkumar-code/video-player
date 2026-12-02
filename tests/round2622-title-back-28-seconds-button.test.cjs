const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 28 seconds button": ["पीछे 28 सेकंड बटन", "28 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 28 seconds button has Hindi and Gujarati names');
