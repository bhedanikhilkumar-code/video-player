const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to middle button", "jump to the middle button half 50 percent seek local file", "#lpHalfBtn"]'));assert.ok(src.includes('id="lpHalfBtn"'));
console.log('PASS the feature finder points Jump to middle button at the lpHalfBtn row');
