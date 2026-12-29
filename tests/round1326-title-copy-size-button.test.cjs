const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy file size button": ["फ़ाइल का आकार कॉपी करें बटन", "ફાઇલનું કદ કૉપિ કરો બટન"]'));
console.log('PASS Copy file size button has Hindi and Gujarati names');
