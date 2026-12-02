const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 25 seconds button": ["आगे 25 सेकंड बटन", "25 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 25 seconds button has Hindi and Gujarati names');
