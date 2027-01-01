const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Unmute and play button": "आवाज़ चालू करके चलाएँ અવાજ ચાલુ કરી ચલાવો unmute play button"'));
console.log('PASS Unmute and play button has Hindi, Gujarati and romanized finder words');
