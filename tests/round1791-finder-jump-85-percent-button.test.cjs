const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 85 percent button", "jump to 85 percent button seek local file", "#lpJump85Btn"]'));assert.ok(src.includes('id="lpJump85Btn"'));
console.log('PASS the feature finder points Jump to 85 percent button at the lpJump85Btn row');
