const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Loop file button": "फ़ाइल दोहराएँ बटन ફાઇલ ફરી ચલાવો બટન loop file button repeat dohrao"'));
console.log('PASS Loop file button has Hindi, Gujarati and romanized finder words');
