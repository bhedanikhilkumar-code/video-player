const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 42 seconds button": ["पीछे 42 सेकंड बटन", "42 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 42 seconds button has Hindi and Gujarati names');
