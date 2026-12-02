const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 0.4x button": ["गति 0.4x करें बटन", "ઝડપ 0.4x કરો બટન"]'));
console.log('PASS Speed 0.4x button has Hindi and Gujarati names');
