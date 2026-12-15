const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy preload setting button": ["प्रीलोड सेटिंग कॉपी करें बटन", "પ્રીલોડ સેટિંગ કૉપિ કરો બટન"]'));
console.log('PASS Copy preload setting button has Hindi and Gujarati names');
