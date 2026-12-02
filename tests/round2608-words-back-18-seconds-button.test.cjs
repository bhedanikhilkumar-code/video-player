const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 18 seconds button": "पीछे 18 सेकंड 18 સેકન્ડ પાછળ back 18 seconds button"'));
console.log('PASS Back 18 seconds button has Hindi, Gujarati and romanized finder words');
