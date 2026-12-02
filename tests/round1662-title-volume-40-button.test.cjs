const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 40 percent button": ["आवाज़ 40 प्रतिशत करें बटन", "અવાજ 40 ટકા કરો બટન"]'));
console.log('PASS Volume 40 percent button has Hindi and Gujarati names');
