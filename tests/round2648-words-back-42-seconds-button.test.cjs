const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 42 seconds button": "पीछे 42 सेकंड 42 સેકન્ડ પાછળ back 42 seconds button"'));
console.log('PASS Back 42 seconds button has Hindi, Gujarati and romanized finder words');
