const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed up button": "थोड़ी तेज़ करें થોડી ઝડપ વધારો forward 10 button aage"'));
console.log('PASS Speed up button has Hindi, Gujarati and romanized finder words');
