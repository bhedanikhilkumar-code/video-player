const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 75 seconds button": "पीछे 75 सेकंड 75 સેકન્ડ પાછળ back 75 seconds button"'));
console.log('PASS Back 75 seconds button has Hindi, Gujarati and romanized finder words');
