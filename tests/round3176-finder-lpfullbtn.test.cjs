const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Full screen button (local file)", "full screen fullscreen button local file video iphone landscape", "#lpFullBtn"]'));
assert.ok(src.includes('__vpWnew283("Full screen button", "#lpFullBtn")'));assert.ok(src.includes('id="lpFullBtn"'));
console.log('PASS the feature finder and What\'s new point at the local Full screen button')
