const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Play from middle button", "#lpPlayMidBtn")'));
console.log('PASS What is new lists Play from middle button');
