const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume half button": "आवाज़ आधी करें અવાજ અડધો કરો volume half button aadhi"'));
console.log('PASS Volume half button has Hindi, Gujarati and romanized finder words');
