const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 120 seconds button": ["आगे 120 सेकंड बटन", "120 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 120 seconds button has Hindi and Gujarati names');
