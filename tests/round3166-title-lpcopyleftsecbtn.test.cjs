const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy time left in seconds button": ["बचा समय सेकंड में कॉपी करें बटन", "બાકી સમય સેકન્ડમાં કૉપિ કરો બટન"]'));
console.log('PASS Copy time left in seconds button has Hindi and Gujarati names');
