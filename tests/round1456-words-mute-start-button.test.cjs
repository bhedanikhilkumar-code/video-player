const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Mute and start button": "म्यूट करें और शुरू पर जाएँ મ્યૂટ કરો અને શરૂઆતમાં જાઓ mute start button"'));
console.log('PASS Mute and start button has Hindi, Gujarati and romanized finder words');
