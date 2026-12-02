const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 4200 seconds button": "पीछे 4200 सेकंड 4200 સેકન્ડ પાછળ back 4200 seconds button"'));
console.log('PASS Back 4200 seconds button has Hindi, Gujarati and romanized finder words');
