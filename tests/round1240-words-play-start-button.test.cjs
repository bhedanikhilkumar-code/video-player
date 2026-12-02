const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Play start button": "शुरू से चलाएँ શરૂઆતથી ચલાવો forward 10 button aage"'));
console.log('PASS Play start button has Hindi, Gujarati and romanized finder words');
