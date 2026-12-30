// Round 6084 fix (w2): the per-file subtitle timing store (vp-suboff.v1) had no name in the
// Storage check panel, so it showed as "Other data (vp-suboff.v1)" beside Settings and Notes -
// a bare key in the list that tells a user what is filling their device. It has a name now, in
// both translated languages.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{
  const o={}; for(let i=0;i<900;i++) o['clip'+i+'.mp4|1000|1700000000000']=-0.5;
  localStorage.setItem('vp-suboff.v1',JSON.stringify(o));
});
await p.click('#storChkBtn');
await p.waitForTimeout(400);
const en=await p.evaluate(()=>document.getElementById('storChkPanel').textContent);
assert.match(en,/Subtitle timing/,'the store is named in the biggest items list');
assert.doesNotMatch(en,/Other data \(vp-suboff\.v1\)/,'and no longer shows as a bare key');
for(const [lang,re_] of [['hi',/[\u0900-\u097F]/],['gu',/[\u0A80-\u0AFF]/]]){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
  assert.equal(await p.evaluate(()=>document.documentElement.lang),lang);
  const t=await p.evaluate(()=>window.T('Subtitle timing'));
  assert.match(t,re_,`the name is translated in ${lang}: ${t}`);
}
assert.deepEqual(errors,[]);
console.log('PASS the subtitle timing store is named, and translated, in the storage check');});
