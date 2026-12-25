const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume quarter button": "आवाज़ चौथाई करें અવાજ ચોથો ભાગ કરો volume quarter button"'));
console.log('PASS Volume quarter button has Hindi, Gujarati and romanized finder words');
