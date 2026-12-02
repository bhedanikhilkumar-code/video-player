const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 50 seconds button": ["आगे 50 सेकंड बटन", "50 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 50 seconds button has Hindi and Gujarati names');
