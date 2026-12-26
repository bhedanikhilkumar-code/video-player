const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy file type button": ["फ़ाइल का प्रकार कॉपी करें बटन", "ફાઇલનો પ્રકાર કૉપિ કરો બટન"]'));
console.log('PASS Copy file type button has Hindi and Gujarati names');
