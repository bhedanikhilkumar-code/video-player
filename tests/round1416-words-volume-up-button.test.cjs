const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume up button": "आवाज़ थोड़ी बढ़ाएँ અવાજ થોડો વધારો volume up button badhao"'));
console.log('PASS Volume up button has Hindi, Gujarati and romanized finder words');
