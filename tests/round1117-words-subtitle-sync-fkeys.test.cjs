const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Subtitle sync keys": "सबटाइटल सिंक कुंजियाँ સબટાઇટલ સિંક કીઓ subtitle sync kunji keys captions timing"'));
console.log('PASS Subtitle sync keys has Hindi, Gujarati and romanized finder words');
