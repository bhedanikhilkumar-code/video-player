const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 4x button": ["गति 4x करें बटन", "ઝડપ 4x કરો બટન"]'));
console.log('PASS Speed 4x button has Hindi and Gujarati names');
