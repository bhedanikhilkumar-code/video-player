const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Slow down button": ["थोड़ी धीमी करें बटन", "થોડી ઝડપ ઘટાડો બટન"]'));
console.log('PASS Slow down button has Hindi and Gujarati names');
