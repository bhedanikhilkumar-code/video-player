const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 240 seconds button": "पीछे 240 सेकंड 240 સેકન્ડ પાછળ back 240 seconds button"'));
console.log('PASS Back 240 seconds button has Hindi, Gujarati and romanized finder words');
