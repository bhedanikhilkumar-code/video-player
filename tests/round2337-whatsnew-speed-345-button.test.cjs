const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Speed 3.45x button", "#lpSpd345Btn")'));
console.log('PASS What is new lists Speed 3.45x button');
