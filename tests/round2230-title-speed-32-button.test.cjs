const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 3.2x button": ["गति 3.2x करें बटन", "ઝડપ 3.2x કરો બટન"]'));
console.log('PASS Speed 3.2x button has Hindi and Gujarati names');
