const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Speed double button", "speed to double button 2x fast playback rate local file", "#lpSpeed2Btn"]'));assert.ok(src.includes('id="lpSpeed2Btn"'));
console.log('PASS the feature finder points Speed double button at the lpSpeed2Btn row');
