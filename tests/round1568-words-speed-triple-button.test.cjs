const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed triple button": "गति तिगुनी करें ઝડપ ત્રણ ગણી કરો speed triple button"'));
console.log('PASS Speed triple button has Hindi, Gujarati and romanized finder words');
