const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 38 seconds button": "पीछे 38 सेकंड 38 સેકન્ડ પાછળ back 38 seconds button"'));
console.log('PASS Back 38 seconds button has Hindi, Gujarati and romanized finder words');
