const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume three quarters button": ["आवाज़ तीन चौथाई करें बटन", "અવાજ ત્રણ ચતુર્થાંશ કરો બટન"]'));
console.log('PASS Volume three quarters button has Hindi and Gujarati names');
