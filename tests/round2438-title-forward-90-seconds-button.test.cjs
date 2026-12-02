const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 90 seconds button": ["आगे 90 सेकंड बटन", "90 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 90 seconds button has Hindi and Gujarati names');
