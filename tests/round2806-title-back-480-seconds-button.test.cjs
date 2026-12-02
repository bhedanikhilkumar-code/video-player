const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 480 seconds button": ["पीछे 480 सेकंड बटन", "480 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 480 seconds button has Hindi and Gujarati names');
