const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 3.4x button": "गति 3.4x करें ઝડપ 3.4x કરો speed 3.4x button"'));
console.log('PASS Speed 3.4x button has Hindi, Gujarati and romanized finder words');
