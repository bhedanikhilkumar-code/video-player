const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed half button": "गति आधी करें ઝડપ અડધી કરો speed half button aadhi"'));
console.log('PASS Speed half button has Hindi, Gujarati and romanized finder words');
