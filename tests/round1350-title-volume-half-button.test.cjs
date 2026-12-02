const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume half button": ["आवाज़ आधी करें बटन", "અવાજ અડધો કરો બટન"]'));
console.log('PASS Volume half button has Hindi and Gujarati names');
