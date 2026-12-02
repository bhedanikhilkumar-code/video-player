const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 1.3x button": ["गति 1.3x करें बटन", "ઝડપ 1.3x કરો બટન"]'));
console.log('PASS Speed 1.3x button has Hindi and Gujarati names');
