const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Play from quarter button": "चौथाई हिस्से से चलाएँ ચોથા ભાગથી ચલાવો play quarter button"'));
console.log('PASS Play from quarter button has Hindi, Gujarati and romanized finder words');
