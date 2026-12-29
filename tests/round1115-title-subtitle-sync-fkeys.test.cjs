const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Subtitle sync keys": ["सबटाइटल सिंक कुंजियाँ", "સબટાઇટલ સિંક કીઓ"]'));
console.log('PASS Subtitle sync keys has Hindi and Gujarati names');
