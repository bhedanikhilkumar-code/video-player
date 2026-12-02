const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 30s button": "30 सेकंड आगे 30 સેકન્ડ આગળ forward 30 button aage"'));
console.log('PASS Forward 30s button has Hindi, Gujarati and romanized finder words');
