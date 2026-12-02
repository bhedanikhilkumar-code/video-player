const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 40 seconds button": ["आगे 40 सेकंड बटन", "40 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 40 seconds button has Hindi and Gujarati names');
