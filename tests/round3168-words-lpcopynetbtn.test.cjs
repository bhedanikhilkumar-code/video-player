const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy network state button": "नेटवर्क स्थिति कॉपी करें નેટવર્ક સ્થિતિ કૉપિ કરો copy network state button browser media idle loading"'));
console.log('PASS Copy network state button has Hindi, Gujarati and romanized finder words');
