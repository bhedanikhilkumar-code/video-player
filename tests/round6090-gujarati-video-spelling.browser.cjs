// Round 6090 fix (w2): the app spelled "video" two ways in Gujarati - વીડિયો in 1002 rows and
// વિડિયો in 32 (35 places). The short િ spelling is gone now, so one word reads the same way
// wherever it appears. Found by the same scan that compares every Gujarati word against the
// spellings the rest of the app uses.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const keys=['This file is not a video or audio file. Choose a media file.','Nothing to save - the filters hide every video in history.','Watch later is full at 50 videos - remove one first.'];
const got=await p.evaluate(ks=>ks.map(k=>[k,window.T(k)]),keys);
for(const [k,v] of got){
  assert.notEqual(v,k,`${k} is translated`);
  assert.match(v,/વીડિયો/,`${k} says વીડિયો: ${v}`);
  assert.doesNotMatch(v,/વિડિયો/,`${k} no longer says વિડિયો: ${v}`);
}
assert.deepEqual(errors,[]);
console.log('PASS the app spells video one way in Gujarati');});
