const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 20 seconds button": ["आगे 20 सेकंड बटन", "20 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 20 seconds button has Hindi and Gujarati names');
