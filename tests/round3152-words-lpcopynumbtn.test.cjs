const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy file number button": "फ़ाइल क्रमांक कॉपी करें ફાઇલ ક્રમાંક કૉપિ કરો copy file number button queue position"'));
console.log('PASS Copy file number button has Hindi, Gujarati and romanized finder words');
