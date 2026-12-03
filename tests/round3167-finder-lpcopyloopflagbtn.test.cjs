const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy repeat flag button", "copy repeat flag button whole video repeat loop on off clipboard local file", "#lpCopyLoopFlagBtn"]'));assert.ok(src.includes('id="lpCopyLoopFlagBtn"'));
console.log('PASS the feature finder points Copy repeat flag button at the lpCopyLoopFlagBtn row');
