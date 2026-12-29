const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume down button": "आवाज़ थोड़ी घटाएँ અવાજ થોડો ઘટાડો volume down button ghatao"'));
console.log('PASS Volume down button has Hindi, Gujarati and romanized finder words');
