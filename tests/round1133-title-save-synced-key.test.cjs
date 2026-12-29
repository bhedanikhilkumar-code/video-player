const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Save synced key": ["सिंक सबटाइटल सेव कुंजी", "સિંક સબટાઇટલ સેવ કી"]'));
console.log('PASS Save synced key has Hindi and Gujarati names');
