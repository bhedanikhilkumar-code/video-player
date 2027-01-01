const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Subtitle sync keys": "सबटाइटल सिंक कुंजियाँ સબટાઇટલ સિંક કીઓ subtitle sync kunji keys captions timing"'));
console.log('PASS Subtitle sync keys has Hindi, Gujarati and romanized finder words');
