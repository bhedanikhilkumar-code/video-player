const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy buffered time button": "लोड हो चुका समय कॉपी करें લોડ થયેલો સમય કૉપિ કરો copy buffered time button loaded"'));
console.log('PASS Copy buffered time button has Hindi, Gujarati and romanized finder words');
