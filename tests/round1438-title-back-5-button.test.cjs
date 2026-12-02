const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 5s button": ["5 सेकंड पीछे बटन", "5 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 5s button has Hindi and Gujarati names');
