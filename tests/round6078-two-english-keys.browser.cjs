// Round 6078 fix (w2): two keys reached T() with no table row, so they stayed English in Hindi and
// Gujarati: the Playlist name fallback (an unnamed list showed "Playlist") and the second sentence
// of the lock card's hint. Found by diffing every T("...") literal in the app against the table.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const keys=['Playlist','Locking pauses playback. Unlock, then press Play to continue.'];
for(const [want,re_] of [['hi',/[\u0900-\u097F]/],['gu',/[\u0A80-\u0AFF]/]]){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
  assert.equal(await p.evaluate(()=>document.documentElement.lang),want);
  const got=await p.evaluate(ks=>ks.map(k=>window.T(k)),keys);
  got.forEach((s,i)=>{assert.notEqual(s,keys[i],`${keys[i]} is translated in ${want}: got ${s}`);assert.match(s,re_,`${keys[i]} is in ${want}`);});
}
assert.deepEqual(errors,[]);
console.log('PASS the Playlist fallback and the lock hint translate in Hindi and Gujarati');});
