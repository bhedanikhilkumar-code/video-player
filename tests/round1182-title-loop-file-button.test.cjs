const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Loop file button": ["फ़ाइल दोहराएँ बटन", "ફાઇલ ફરી ચલાવો બટન"]'));
console.log('PASS Loop file button has Hindi and Gujarati names');
