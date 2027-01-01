const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy seeking state button": "सीक स्थिति कॉपी करें સીક સ્થિતિ કૉપિ કરો copy seeking state button player seeking not seeking"'));
console.log('PASS Copy seeking state button has Hindi, Gujarati and romanized finder words');
