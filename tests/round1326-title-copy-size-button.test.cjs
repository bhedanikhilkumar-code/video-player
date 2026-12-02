const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy file size button": ["फ़ाइल का आकार कॉपी करें बटन", "ફાઇલનું કદ કૉપિ કરો બટન"]'));
console.log('PASS Copy file size button has Hindi and Gujarati names');
