const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume down button": ["आवाज़ थोड़ी घटाएँ बटन", "અવાજ થોડો ઘટાડો બટન"]'));
console.log('PASS Volume down button has Hindi and Gujarati names');
