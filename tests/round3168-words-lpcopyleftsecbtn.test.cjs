const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy time left in seconds button": "बचा समय सेकंड में कॉपी करें બાકી સમય સેકન્ડમાં કૉપિ કરો copy time left in seconds button remaining"'));
console.log('PASS Copy time left in seconds button has Hindi, Gujarati and romanized finder words');
