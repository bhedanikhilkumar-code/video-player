const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 2 seconds button": ["पीछे 2 सेकंड बटन", "2 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 2 seconds button has Hindi and Gujarati names');
