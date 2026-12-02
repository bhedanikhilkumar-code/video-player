const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 240 seconds button": ["पीछे 240 सेकंड बटन", "240 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 240 seconds button has Hindi and Gujarati names');
