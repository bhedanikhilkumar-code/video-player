const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy seeking state button": ["सीक स्थिति कॉपी करें बटन", "સીક સ્થિતિ કૉપિ કરો બટન"]'));
console.log('PASS Copy seeking state button has Hindi and Gujarati names');
