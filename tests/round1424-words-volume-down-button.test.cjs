const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume down button": "आवाज़ थोड़ी घटाएँ અવાજ થોડો ઘટાડો volume down button ghatao"'));
console.log('PASS Volume down button has Hindi, Gujarati and romanized finder words');
