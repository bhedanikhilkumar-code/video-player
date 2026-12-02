const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed one and a half button": ["गति डेढ़ गुनी करें बटन", "ઝડપ દોઢી કરો બટન"]'));
console.log('PASS Speed one and a half button has Hindi and Gujarati names');
