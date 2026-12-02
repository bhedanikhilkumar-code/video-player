const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 3000 seconds button": "आगे 3000 सेकंड 3000 સેકન્ડ આગળ forward 3000 seconds button"'));
console.log('PASS Forward 3000 seconds button has Hindi, Gujarati and romanized finder words');
