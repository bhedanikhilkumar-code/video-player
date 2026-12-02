const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Speed 2.75x button", "#lpSpd275Btn")'));
console.log('PASS What is new lists Speed 2.75x button');
