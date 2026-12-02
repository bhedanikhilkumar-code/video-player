const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 10s button": ["10 सेकंड आगे बटन", "10 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 10s button has Hindi and Gujarati names');
