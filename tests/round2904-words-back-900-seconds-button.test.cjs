const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 900 seconds button": "पीछे 900 सेकंड 900 સેકન્ડ પાછળ back 900 seconds button"'));
console.log('PASS Back 900 seconds button has Hindi, Gujarati and romanized finder words');
