const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 75 seconds button": "आगे 75 सेकंड 75 સેકન્ડ આગળ forward 75 seconds button"'));
console.log('PASS Forward 75 seconds button has Hindi, Gujarati and romanized finder words');
