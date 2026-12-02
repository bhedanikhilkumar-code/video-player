const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 1800 seconds button": "आगे 1800 सेकंड 1800 સેકન્ડ આગળ forward 1800 seconds button"'));
console.log('PASS Forward 1800 seconds button has Hindi, Gujarati and romanized finder words');
