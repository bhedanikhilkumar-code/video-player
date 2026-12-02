const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 5 percent button": ["आवाज़ 5 प्रतिशत करें बटन", "અવાજ 5 ટકા કરો બટન"]'));
console.log('PASS Volume 5 percent button has Hindi and Gujarati names');
