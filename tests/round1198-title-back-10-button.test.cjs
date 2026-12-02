const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 10s button": ["10 सेकंड पीछे बटन", "10 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 10s button has Hindi and Gujarati names');
