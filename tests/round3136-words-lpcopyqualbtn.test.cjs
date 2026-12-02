const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy quality label button": "गुणवत्ता लेबल कॉपी करें ગુણવત્તા લેબલ કૉપિ કરો copy quality label button 1080p"'));
console.log('PASS Copy quality label button has Hindi, Gujarati and romanized finder words');
