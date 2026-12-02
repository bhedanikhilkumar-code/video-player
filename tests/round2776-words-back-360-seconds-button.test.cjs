const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 360 seconds button": "पीछे 360 सेकंड 360 સેકન્ડ પાછળ back 360 seconds button"'));
console.log('PASS Back 360 seconds button has Hindi, Gujarati and romanized finder words');
