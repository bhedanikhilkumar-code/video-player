const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 300 seconds button": ["पीछे 300 सेकंड बटन", "300 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 300 seconds button has Hindi and Gujarati names');
