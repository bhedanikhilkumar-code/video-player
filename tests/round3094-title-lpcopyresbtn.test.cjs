const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy video size button": ["वीडियो का आकार कॉपी करें बटन", "વિડિઓનું કદ કૉપિ કરો બટન"]'));
console.log('PASS Copy video size button has Hindi and Gujarati names');
