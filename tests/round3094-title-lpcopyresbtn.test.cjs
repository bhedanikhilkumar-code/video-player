const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy video size button": ["वीडियो का आकार कॉपी करें बटन", "વિડિઓનું કદ કૉપિ કરો બટન"]'));
console.log('PASS Copy video size button has Hindi and Gujarati names');
