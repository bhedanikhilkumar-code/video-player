const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 720 seconds button": ["आगे 720 सेकंड बटन", "720 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 720 seconds button has Hindi and Gujarati names');
