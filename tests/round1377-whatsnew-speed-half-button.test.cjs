const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Speed half button", "#lpSpeedHalfBtn")'));
console.log('PASS What is new lists Speed half button');
