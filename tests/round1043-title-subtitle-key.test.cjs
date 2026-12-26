const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Subtitle file key": ["सबटाइटल फ़ाइल कुंजी", "સબટાઇટલ ફાઇલ કી"]'));
console.log('PASS Subtitle file key has Hindi and Gujarati names');
