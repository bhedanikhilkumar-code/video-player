const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Mute button": "म्यूट बटन મ્યૂટ બટન mute button awaaz band chalu silent"'));
console.log('PASS Mute button has Hindi, Gujarati and romanized finder words');
