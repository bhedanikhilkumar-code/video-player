const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 2400 seconds button": "पीछे 2400 सेकंड 2400 સેકન્ડ પાછળ back 2400 seconds button"'));
console.log('PASS Back 2400 seconds button has Hindi, Gujarati and romanized finder words');
