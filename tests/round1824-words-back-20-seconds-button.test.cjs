const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 20 seconds button": "पीछे 20 सेकंड 20 સેકન્ડ પાછળ back 20 seconds button"'));
console.log('PASS Back 20 seconds button has Hindi, Gujarati and romanized finder words');
