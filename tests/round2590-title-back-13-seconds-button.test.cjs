const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 13 seconds button": ["पीछे 13 सेकंड बटन", "13 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 13 seconds button has Hindi and Gujarati names');
