const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy video size button": "वीडियो का आकार कॉपी करें વિડિઓનું કદ કૉપિ કરો copy video size button resolution"'));
console.log('PASS Copy video size button has Hindi, Gujarati and romanized finder words');
