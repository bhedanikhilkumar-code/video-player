const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Slow down button": "थोड़ी धीमी करें થોડી ઝડપ ઘટાડો forward 10 button aage"'));
console.log('PASS Slow down button has Hindi, Gujarati and romanized finder words');
