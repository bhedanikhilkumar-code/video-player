const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy preload setting button", "copy preload setting button player preload auto metadata none clipboard local file", "#lpCopyPreloadBtn"]'));assert.ok(src.includes('id="lpCopyPreloadBtn"'));
console.log('PASS the feature finder points Copy preload setting button at the lpCopyPreloadBtn row');
