const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 10 percent button": ["आवाज़ 10 प्रतिशत करें बटन", "અવાજ 10 ટકા કરો બટન"]'));
console.log('PASS Volume 10 percent button has Hindi and Gujarati names');
