const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 40 seconds button": "पीछे 40 सेकंड 40 સેકન્ડ પાછળ back 40 seconds button"'));
console.log('PASS Back 40 seconds button has Hindi, Gujarati and romanized finder words');
