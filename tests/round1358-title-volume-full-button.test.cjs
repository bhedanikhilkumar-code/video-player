const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume full button": ["आवाज़ पूरी करें बटन", "અવાજ પૂરો કરો બટન"]'));
console.log('PASS Volume full button has Hindi and Gujarati names');
