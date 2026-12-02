const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 420 seconds button": ["आगे 420 सेकंड बटन", "420 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 420 seconds button has Hindi and Gujarati names');
