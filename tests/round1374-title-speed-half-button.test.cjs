const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed half button": ["गति आधी करें बटन", "ઝડપ અડધી કરો બટન"]'));
console.log('PASS Speed half button has Hindi and Gujarati names');
