const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 180 seconds button": "आगे 180 सेकंड 180 સેકન્ડ આગળ forward 180 seconds button"'));
console.log('PASS Forward 180 seconds button has Hindi, Gujarati and romanized finder words');
