const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy seeking state button", "copy seeking state button player jumping seeking not seeking clipboard local file", "#lpCopySeekBtn"]'));assert.ok(src.includes('id="lpCopySeekBtn"'));
console.log('PASS the feature finder points Copy seeking state button at the lpCopySeekBtn row');
