const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy buffered time button": ["लोड हो चुका समय कॉपी करें बटन", "લોડ થયેલો સમય કૉપિ કરો બટન"]'));
console.log('PASS Copy buffered time button has Hindi and Gujarati names');
