const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 2.25x button": ["गति 2.25x करें बटन", "ઝડપ 2.25x કરો બટન"]'));
console.log('PASS Speed 2.25x button has Hindi and Gujarati names');
