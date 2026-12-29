// Round 6085 (w2): the four biggest stores the app keeps - the player's own controls, where each
// file was left, the saved cue sheets and today's goal - showed in the Storage check as
// "Other data (vp-...)", so the list named Settings and Notes and then went quiet on exactly the
// entries most likely to sit at the top. They have names now, in both translated languages.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{
  localStorage.setItem('vp-lp.v1',JSON.stringify({gain:100,pad:'x'.repeat(9000)}));
  localStorage.setItem('vp-lp-pos.v1',JSON.stringify({pad:'x'.repeat(8000)}));
  localStorage.setItem('vp-playback-cues.v1',JSON.stringify({pad:'x'.repeat(7000)}));
  localStorage.setItem('vp-today.v1',JSON.stringify({pad:'x'.repeat(6000)}));
});
await p.click('#storChkBtn');
await p.waitForTimeout(400);
const en=await p.evaluate(()=>document.getElementById('storChkPanel').textContent);
for(const name of ['Player controls','Playback positions','Saved cue sheets',"Today's goal"])
  assert.match(en,new RegExp(name.replace("'","'")),`${name} is named in the biggest items list`);
for(const k of ['vp-lp.v1','vp-lp-pos.v1','vp-playback-cues.v1','vp-today.v1'])
  assert.doesNotMatch(en,new RegExp('Other data \\('+k.replace(/[.]/g,'\\.')+'\\)'),`${k} no longer shows as a bare key`);
for(const [lang,re_] of [['hi',/[\u0900-\u097F]/],['gu',/[\u0A80-\u0AFF]/]]){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
  assert.equal(await p.evaluate(()=>document.documentElement.lang),lang);
  for(const name of ['Player controls','Playback positions','Saved cue sheets',"Today's goal"]){
    const t=await p.evaluate(n=>window.T(n),name);
    assert.notEqual(t,name,`${name} is translated in ${lang}`);
    assert.match(t,re_,`${name} is in ${lang}: ${t}`);
  }
}
assert.deepEqual(errors,[]);
console.log('PASS the four biggest stores are named, and translated, in the storage check');});
