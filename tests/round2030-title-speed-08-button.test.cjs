const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 0.8x button": ["गति 0.8x करें बटन", "ઝડપ 0.8x કરો બટન"]'));
console.log('PASS Speed 0.8x button has Hindi and Gujarati names');
