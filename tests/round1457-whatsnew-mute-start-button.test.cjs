const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Mute and start button", "#lpMuteStartBtn")'));
console.log('PASS What is new lists Mute and start button');
