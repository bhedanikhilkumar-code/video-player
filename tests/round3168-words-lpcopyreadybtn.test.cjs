const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy ready state button": "तैयार स्थिति कॉपी करें તૈયાર સ્થિતિ કૉપિ કરો copy ready state button media ready metadata"'));
console.log('PASS Copy ready state button has Hindi, Gujarati and romanized finder words');
