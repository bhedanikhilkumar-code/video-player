const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Forward 1500 seconds button", "#lpFwd1500Btn")'));
console.log('PASS What is new lists Forward 1500 seconds button');
