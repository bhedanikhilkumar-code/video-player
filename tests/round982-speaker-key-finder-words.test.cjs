const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.match(src,/"Speaker key": "[^"]*kunji[^"]*"/);
console.log('PASS Speaker key has romanized Hindi finder words');
