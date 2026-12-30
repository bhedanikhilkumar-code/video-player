const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Save list key": "सूची सेव करें कुंजी યાદી સેવ કરો કી save list kunji key dollar txt file suchi sahejo"'));
console.log('PASS Save list key has Hindi, Gujarati and romanized finder words');
