const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Jump to 15 percent button", "#lpJump15Btn")'));
console.log('PASS What is new lists Jump to 15 percent button');
