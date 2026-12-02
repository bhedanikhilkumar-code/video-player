const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Play pause button": "चलाएँ या रोकें ચલાવો અથવા રોકો forward 10 button aage"'));
console.log('PASS Play pause button has Hindi, Gujarati and romanized finder words');
