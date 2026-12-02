const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy end time button": ["कुल अवधि कॉपी करें बटन", "કુલ સમયગાળો કૉપિ કરો બટન"]'));
console.log('PASS Copy end time button has Hindi and Gujarati names');
