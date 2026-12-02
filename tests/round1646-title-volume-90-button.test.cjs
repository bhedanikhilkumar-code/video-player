const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 90 percent button": ["आवाज़ 90 प्रतिशत करें बटन", "અવાજ 90 ટકા કરો બટન"]'));
console.log('PASS Volume 90 percent button has Hindi and Gujarati names');
