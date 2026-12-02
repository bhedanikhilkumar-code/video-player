const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy time left button": ["बचा हुआ समय कॉपी करें बटन", "બાકી સમય કૉપિ કરો બટન"]'));
console.log('PASS Copy time left button has Hindi and Gujarati names');
