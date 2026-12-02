const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 1.1x button": "गति 1.1x करें ઝડપ 1.1x કરો speed 1.1x button"'));
console.log('PASS Speed 1.1x button has Hindi, Gujarati and romanized finder words');
