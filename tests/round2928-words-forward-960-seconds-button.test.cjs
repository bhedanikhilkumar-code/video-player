const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 960 seconds button": "आगे 960 सेकंड 960 સેકન્ડ આગળ forward 960 seconds button"'));
console.log('PASS Forward 960 seconds button has Hindi, Gujarati and romanized finder words');
