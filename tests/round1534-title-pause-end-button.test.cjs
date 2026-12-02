const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Pause near end button": ["अंत के पास रोकें बटन", "અંત પાસે રોકો બટન"]'));
console.log('PASS Pause near end button has Hindi and Gujarati names');
