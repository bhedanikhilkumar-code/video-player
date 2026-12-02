const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 25 seconds button": "आगे 25 सेकंड 25 સેકન્ડ આગળ forward 25 seconds button"'));
console.log('PASS Forward 25 seconds button has Hindi, Gujarati and romanized finder words');
