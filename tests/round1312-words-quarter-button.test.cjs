const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Quarter button": "चौथाई हिस्से पर जाएँ ચોથા ભાગ પર જાઓ quarter button chauthai"'));
console.log('PASS Quarter button has Hindi, Gujarati and romanized finder words');
