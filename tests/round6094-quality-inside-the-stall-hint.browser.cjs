// Round 6094 fix (w2): the stall hint kept the English word Quality inside a translated sentence,
// while every other row in the app writes क्वालिटी (53 rows) or ક્વાલિટી (22). Found by looking
// for English names inside translated rows whose concept the app does translate elsewhere.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const K='Try a lower Quality, then wait for the buffer to recover.';
const T=()=>p.evaluate(x=>window.T(x),K);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
let v=await T();
assert.doesNotMatch(v,/Quality/,'the Hindi hint no longer says Quality: '+v);
assert.match(v,/क्वालिटी/,'it says क्वालिटी: '+v);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
v=await T();
assert.doesNotMatch(v,/Quality/,'the Gujarati hint no longer says Quality: '+v);
assert.match(v,/ક્વાલિટી/,'it says ક્વાલિટી: '+v);
assert.deepEqual(errors,[]);
console.log('PASS the stall hint names quality the way the rest of the app does');});
