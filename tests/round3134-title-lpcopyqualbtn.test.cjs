const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy quality label button": ["गुणवत्ता लेबल कॉपी करें बटन", "ગુણવત્તા લેબલ કૉપિ કરો બટન"]'));
console.log('PASS Copy quality label button has Hindi and Gujarati names');
