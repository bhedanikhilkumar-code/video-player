const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 1.75x button": ["गति 1.75x करें बटन", "ઝડપ 1.75x કરો બટન"]'));
console.log('PASS Speed 1.75x button has Hindi and Gujarati names');
