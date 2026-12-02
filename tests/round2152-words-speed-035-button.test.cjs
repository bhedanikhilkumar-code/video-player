const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 0.35x button": "गति 0.35x करें ઝડપ 0.35x કરો speed 0.35x button"'));
console.log('PASS Speed 0.35x button has Hindi, Gujarati and romanized finder words');
