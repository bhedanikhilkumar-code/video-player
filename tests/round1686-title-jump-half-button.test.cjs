const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to middle button": ["बीच में जाएँ बटन", "મધ્યમાં જાઓ બટન"]'));
console.log('PASS Jump to middle button has Hindi and Gujarati names');
