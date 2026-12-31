// Round 6086 (w2): the tour record and the tip rotation were the last two stores a fresh profile
// keeps that the Storage check could not name, so the biggest-items list ended with "Other data
// (vp-tips.v1)" and "Other data (vp-tour.v1)". With these named, a fresh profile has no bare key
// left in that list.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.click('#storChkBtn');
await p.waitForTimeout(400);
const text=await p.evaluate(()=>document.getElementById('storChkPanel').textContent);
assert.doesNotMatch(text,/Other data \(vp-/,'no bare key in the biggest items list: '+text.slice(0,160));
assert.match(text,/First-run tour|Tip of the day/,'the named rows are there');
for(const [lang,re_] of [['hi',/[\u0900-\u097F]/],['gu',/[\u0A80-\u0AFF]/]]){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
  assert.equal(await p.evaluate(()=>document.documentElement.lang),lang);
  const t=await p.evaluate(()=>window.T('Tip of the day'));
  assert.match(t,re_,`Tip of the day is translated in ${lang}: ${t}`);
  const panel=await p.evaluate(()=>document.getElementById('storChkPanel').textContent);
  assert.doesNotMatch(panel,/Other data \(vp-/,'and the translated list has no bare key either');
}
assert.deepEqual(errors,[]);
console.log('PASS a fresh profile has no bare key in the storage check, in any language');});
