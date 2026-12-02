const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume up button": ["आवाज़ थोड़ी बढ़ाएँ बटन", "અવાજ થોડો વધારો બટન"]'));
console.log('PASS Volume up button has Hindi and Gujarati names');
