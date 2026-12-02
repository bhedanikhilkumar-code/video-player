const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.match(src,/"Sort keys": "[^"]*kunji[^"]*"/);
console.log('PASS Sort keys has romanized Hindi finder words');
