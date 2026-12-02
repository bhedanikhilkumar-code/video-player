const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 11 seconds button": "पीछे 11 सेकंड 11 સેકન્ડ પાછળ back 11 seconds button"'));
console.log('PASS Back 11 seconds button has Hindi, Gujarati and romanized finder words');
