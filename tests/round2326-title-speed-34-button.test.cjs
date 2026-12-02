const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 3.4x button": ["गति 3.4x करें बटन", "ઝડપ 3.4x કરો બટન"]'));
console.log('PASS Speed 3.4x button has Hindi and Gujarati names');
