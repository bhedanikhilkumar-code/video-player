const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 6000 seconds button": "पीछे 6000 सेकंड 6000 સેકન્ડ પાછળ back 6000 seconds button"'));
console.log('PASS Back 6000 seconds button has Hindi, Gujarati and romanized finder words');
