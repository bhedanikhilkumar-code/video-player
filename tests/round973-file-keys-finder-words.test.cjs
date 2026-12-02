const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.match(src,/"File player keys": "[^"]*kunji[^"]*"/);
console.log('PASS File player keys has romanized Hindi finder words');
