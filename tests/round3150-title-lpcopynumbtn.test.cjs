const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy file number button": ["फ़ाइल क्रमांक कॉपी करें बटन", "ફાઇલ ક્રમાંક કૉપિ કરો બટન"]'));
console.log('PASS Copy file number button has Hindi and Gujarati names');
