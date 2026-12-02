const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 60 percent button", "jump to 60 percent button seek local file", "#lpJump60Btn"]'));assert.ok(src.includes('id="lpJump60Btn"'));
console.log('PASS the feature finder points Jump to 60 percent button at the lpJump60Btn row');
