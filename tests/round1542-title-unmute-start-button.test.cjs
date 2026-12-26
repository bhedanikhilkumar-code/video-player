const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Unmute and play button": ["आवाज़ चालू करके चलाएँ बटन", "અવાજ ચાલુ કરી ચલાવો બટન"]'));
console.log('PASS Unmute and play button has Hindi and Gujarati names');
