const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 5s button": ["5 सेकंड आगे बटन", "5 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 5s button has Hindi and Gujarati names');
