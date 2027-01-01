const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Three quarters button": ["तीन चौथाई पर जाएँ बटन", "ત્રણ ચતુર્થાંશ પર જાઓ બટન"]'));
console.log('PASS Three quarters button has Hindi and Gujarati names');
