// Round 5998 fix (w2): "Every old row is pinned - unpin one first." was the one key in the app with no
// Hindi or Gujarati row - the key-coverage check was red on it. The cleanup button answered a reader on
// either language in English. This checks the row is there and that the app renders it in both.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const keys=['Every old row is pinned - unpin one first.','Every row in history is pinned - unpin one first.'];
for(const k of keys) assert.equal(await p.evaluate(x=>window.T(x),k),k,'English stays the English words: '+k);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
for(const k of keys){const v=await p.evaluate(x=>window.T(x),k);assert.match(String(v),/पिन की हुई है/, 'the line is Hindi, got: '+v);}
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
for(const k of keys){const v=await p.evaluate(x=>window.T(x),k);assert.match(String(v),/પિન થયેલી છે/, 'the line is Gujarati, got: '+v);}
assert.deepEqual(errors,[]);console.log('PASS the pinned-rows toast line is translated');});
