const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 30s button": ["30 सेकंड आगे बटन", "30 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 30s button has Hindi and Gujarati names');
