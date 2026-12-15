const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy time in seconds button": ["समय सेकंड में कॉपी करें बटन", "સમય સેકન્ડમાં કૉપિ કરો બટન"]'));
console.log('PASS Copy time in seconds button has Hindi and Gujarati names');
