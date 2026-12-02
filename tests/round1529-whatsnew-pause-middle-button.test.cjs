const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Pause at middle button", "#lpPauseMidBtn")'));
console.log('PASS What is new lists Pause at middle button');
