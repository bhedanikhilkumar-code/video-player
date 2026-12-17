const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy error state button": "त्रुटि स्थिति कॉपी करें ભૂલ સ્થિતિ કૉપિ કરો copy error state button media error none decode"'));
console.log('PASS Copy error state button has Hindi, Gujarati and romanized finder words');
