const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume quarter button": ["आवाज़ चौथाई करें बटन", "અવાજ ચોથો ભાગ કરો બટન"]'));
console.log('PASS Volume quarter button has Hindi and Gujarati names');
