const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed up button": ["थोड़ी तेज़ करें बटन", "થોડી ઝડપ વધારો બટન"]'));
console.log('PASS Speed up button has Hindi and Gujarati names');
