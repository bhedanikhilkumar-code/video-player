const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 960 seconds button": ["पीछे 960 सेकंड बटन", "960 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 960 seconds button has Hindi and Gujarati names');
