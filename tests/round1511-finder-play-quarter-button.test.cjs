const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Play from quarter button", "play from a quarter button start 25 percent local file", "#lpPlayQuarterBtn"]'));assert.ok(src.includes('id="lpPlayQuarterBtn"'));
console.log('PASS the feature finder points Play from quarter button at the lpPlayQuarterBtn row');
