const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to middle button": "बीच में जाएँ મધ્યમાં જાઓ jump middle button"'));
console.log('PASS Jump to middle button has Hindi, Gujarati and romanized finder words');
