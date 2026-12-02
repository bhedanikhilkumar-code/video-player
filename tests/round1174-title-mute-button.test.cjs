const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Mute button": ["म्यूट बटन", "મ્યૂટ બટન"]'));
console.log('PASS Mute button has Hindi and Gujarati names');
