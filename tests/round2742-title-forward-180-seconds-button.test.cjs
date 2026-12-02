const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 180 seconds button": ["आगे 180 सेकंड बटन", "180 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 180 seconds button has Hindi and Gujarati names');
