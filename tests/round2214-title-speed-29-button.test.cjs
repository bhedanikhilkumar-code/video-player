const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 2.9x button": ["गति 2.9x करें बटन", "ઝડપ 2.9x કરો બટન"]'));
console.log('PASS Speed 2.9x button has Hindi and Gujarati names');
