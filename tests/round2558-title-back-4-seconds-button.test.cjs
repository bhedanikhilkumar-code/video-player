const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 4 seconds button": ["पीछे 4 सेकंड बटन", "4 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 4 seconds button has Hindi and Gujarati names');
