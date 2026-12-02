const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Pause at middle button": ["बीच में रोकें बटन", "વચ્ચે રોકો બટન"]'));
console.log('PASS Pause at middle button has Hindi and Gujarati names');
