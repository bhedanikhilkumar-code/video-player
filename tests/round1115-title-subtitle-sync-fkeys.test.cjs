const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Subtitle sync keys": ["सबटाइटल सिंक कुंजियाँ", "સબટાઇટલ સિંક કીઓ"]'));
console.log('PASS Subtitle sync keys has Hindi and Gujarati names');
