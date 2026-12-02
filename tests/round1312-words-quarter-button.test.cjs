const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Quarter button": "चौथाई हिस्से पर जाएँ ચોથા ભાગ પર જાઓ quarter button chauthai"'));
console.log('PASS Quarter button has Hindi, Gujarati and romanized finder words');
