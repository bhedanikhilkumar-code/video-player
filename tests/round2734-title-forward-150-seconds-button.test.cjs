const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 150 seconds button": ["आगे 150 सेकंड बटन", "150 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 150 seconds button has Hindi and Gujarati names');
