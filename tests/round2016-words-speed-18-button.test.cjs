const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 1.8x button": "गति 1.8x करें ઝડપ 1.8x કરો speed 1.8x button"'));
console.log('PASS Speed 1.8x button has Hindi, Gujarati and romanized finder words');
