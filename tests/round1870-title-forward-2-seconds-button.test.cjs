const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 2 seconds button": ["आगे 2 सेकंड बटन", "2 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 2 seconds button has Hindi and Gujarati names');
