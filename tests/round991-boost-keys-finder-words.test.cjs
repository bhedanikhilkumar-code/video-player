const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.match(src,/"Volume boost keys": "[^"]*kunji[^"]*"/);
console.log('PASS Volume boost keys has romanized Hindi finder words');
