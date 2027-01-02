// Round 6087 (w2): the five per-file memories a heavy user builds up - speed, volume, the
// equalizer, the practice loops and the player view - showed as "Other data (vp-...)" in the
// Storage check, which is exactly where a full device shows them first.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{
  const pad=n=>'x'.repeat(n);
  localStorage.setItem('vp-lpspeeds.v1',JSON.stringify({a:pad(9000)}));
  localStorage.setItem('vp-lpvols.v1',JSON.stringify({a:pad(8000)}));
  localStorage.setItem('vp-lpeqs.v1',JSON.stringify({a:pad(7000)}));
  localStorage.setItem('vp-lploops.v1',JSON.stringify({a:pad(6000)}));
  localStorage.setItem('vp-lpview.v1',JSON.stringify({a:pad(5000)}));
});
await p.click('#storChkBtn');
await p.waitForTimeout(400);
const text=await p.evaluate(()=>document.getElementById('storChkPanel').textContent);
for(const n of ['Speed per file','Volume per file','Equalizer per file','Practice loops per file','Player view'])
  assert.match(text,new RegExp(n),`${n} is named in the biggest items list`);
for(const k of ['vp-lpspeeds.v1','vp-lpvols.v1','vp-lpeqs.v1','vp-lploops.v1','vp-lpview.v1'])
  assert.doesNotMatch(text,new RegExp('Other data \\('+k.replace(/\./g,'\\.')+'\\)'),`${k} no longer shows as a bare key`);
for(const [lang,re_] of [['hi',/[\u0900-\u097F]/],['gu',/[\u0A80-\u0AFF]/]]){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
  assert.equal(await p.evaluate(()=>document.documentElement.lang),lang);
  for(const n of ['Speed per file','Volume per file','Equalizer per file','Practice loops per file','Player view']){
    const t=await p.evaluate(x=>window.T(x),n);
    assert.notEqual(t,n,`${n} is translated in ${lang}`);
    assert.match(t,re_,`${n} is in ${lang}: ${t}`);
  }
}
assert.deepEqual(errors,[]);
console.log('PASS the five per-file stores are named, and translated, in the storage check');});
