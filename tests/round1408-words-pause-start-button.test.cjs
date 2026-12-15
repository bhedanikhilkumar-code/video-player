const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Stop button": "रोकें और शुरू पर जाएँ રોકો અને શરૂઆતમાં જાઓ stop button rokein"'));
console.log('PASS Stop button has Hindi, Gujarati and romanized finder words');
