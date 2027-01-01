const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy length button": ["वीडियो की लंबाई कॉपी करें बटन", "વિડિઓની લંબાઈ કૉપિ કરો બટન"]'));
console.log('PASS Copy length button has Hindi and Gujarati names');
