const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy network state button": ["नेटवर्क स्थिति कॉपी करें बटन", "નેટવર્ક સ્થિતિ કૉપિ કરો બટન"]'));
console.log('PASS Copy network state button has Hindi and Gujarati names');
