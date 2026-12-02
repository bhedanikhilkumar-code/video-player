const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 4800 seconds button": ["पीछे 4800 सेकंड बटन", "4800 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 4800 seconds button has Hindi and Gujarati names');
