const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Forward 4800 seconds button", "#lpFwd4800Btn")'));
console.log('PASS What is new lists Forward 4800 seconds button');
