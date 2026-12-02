const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 360 seconds button": "आगे 360 सेकंड 360 સેકન્ડ આગળ forward 360 seconds button"'));
console.log('PASS Forward 360 seconds button has Hindi, Gujarati and romanized finder words');
