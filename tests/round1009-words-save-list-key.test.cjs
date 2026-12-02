const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Save list key": "सूची सहेजें कुंजी યાદી સાચવો કી save list kunji key dollar txt file suchi sahejo"'));
console.log('PASS Save list key has Hindi, Gujarati and romanized finder words');
