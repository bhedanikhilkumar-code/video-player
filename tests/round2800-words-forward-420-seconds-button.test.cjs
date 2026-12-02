const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 420 seconds button": "आगे 420 सेकंड 420 સેકન્ડ આગળ forward 420 seconds button"'));
console.log('PASS Forward 420 seconds button has Hindi, Gujarati and romanized finder words');
