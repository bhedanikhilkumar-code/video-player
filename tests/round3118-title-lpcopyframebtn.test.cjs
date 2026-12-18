const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy frame number button": ["फ़्रेम नंबर कॉपी करें बटन", "ફ્રેમ નંબર કૉપિ કરો બટન"]'));
console.log('PASS Copy frame number button has Hindi and Gujarati names');
