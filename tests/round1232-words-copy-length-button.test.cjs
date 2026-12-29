const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy length button": "वीडियो की लंबाई कॉपी करें વિડિઓની લંબાઈ કૉપિ કરો forward 10 button aage"'));
console.log('PASS Copy length button has Hindi, Gujarati and romanized finder words');
