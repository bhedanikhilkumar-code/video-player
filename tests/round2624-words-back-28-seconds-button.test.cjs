const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 28 seconds button": "पीछे 28 सेकंड 28 સેકન્ડ પાછળ back 28 seconds button"'));
console.log('PASS Back 28 seconds button has Hindi, Gujarati and romanized finder words');
