const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy play state button": ["प्ले स्थिति कॉपी करें बटन", "પ્લે સ્થિતિ કૉપિ કરો બટન"]'));
console.log('PASS Copy play state button has Hindi and Gujarati names');
