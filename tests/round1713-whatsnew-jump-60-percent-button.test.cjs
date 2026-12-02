const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Jump to 60 percent button", "#lpJump60Btn")'));
console.log('PASS What is new lists Jump to 60 percent button');
