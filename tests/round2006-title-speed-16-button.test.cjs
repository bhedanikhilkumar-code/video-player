const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 1.6x button": ["गति 1.6x करें बटन", "ઝડપ 1.6x કરો બટન"]'));
console.log('PASS Speed 1.6x button has Hindi and Gujarati names');
