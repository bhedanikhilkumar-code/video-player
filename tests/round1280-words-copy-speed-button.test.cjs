const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy speed button": "चलाने की गति कॉपी करें ચલાવવાની ઝડપ કૉપિ કરો forward 10 button aage"'));
console.log('PASS Copy speed button has Hindi, Gujarati and romanized finder words');
