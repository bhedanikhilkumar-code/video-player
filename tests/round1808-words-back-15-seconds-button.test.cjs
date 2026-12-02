const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 15 seconds button": "पीछे 15 सेकंड 15 સેકન્ડ પાછળ back 15 seconds button"'));
console.log('PASS Back 15 seconds button has Hindi, Gujarati and romanized finder words');
