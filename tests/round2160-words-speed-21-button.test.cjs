const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 2.1x button": "गति 2.1x करें ઝડપ 2.1x કરો speed 2.1x button"'));
console.log('PASS Speed 2.1x button has Hindi, Gujarati and romanized finder words');
