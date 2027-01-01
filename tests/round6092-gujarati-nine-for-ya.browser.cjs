// Round 6092 fix (w2): four Gujarati rows had the digit ૯ where the letter ય belongs - "વાંચી શકા૯
// નહી", "સાચવી શકા૯ નહી", "દૂર થઈ જા૯ છે", "સંભળા૯ છે" - so the words read as nonsense with a
// number in the middle. The two "નહી" endings in the same rows also lost their anusvara. Found by
// scanning the translated rows for digits of the row's own script, which the app never uses for
// numbers.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const keys=['Could not read the sound of this file.','Could not save the sound of this file.','That file could not be read.','Both players share the same sound - mute one if it gets noisy.','Keeps casual glances out. It is not a safe - clearing this site\'s data removes it.'];
const got=await p.evaluate(ks=>ks.map(k=>[k,window.T(k)]),keys);
for(const [k,v] of got){
  assert.doesNotMatch(v,/\u0AE9/,`${k} carries no Gujarati digit ૯: ${v}`);
  assert.match(v,/[\u0A80-\u0AFF]/,`${k} is translated: ${v}`);
}
assert.match(got[0][1],/વાંચી શકાયું નહીં/,'the read-sound row says શકાયું નહીં: '+got[0][1]);
assert.match(got[1][1],/સાચવી શકાયું નહીં/,'the save-sound row says શકાયું નહીં');
assert.match(got[3][1],/સંભળાય છે/,'the shared-sound row says સંભળાય છે');
assert.match(got[4][1],/જાય છે/,'the lock hint says જાય છે');
assert.deepEqual(errors,[]);
console.log('PASS the four rows use ય, not the digit ૯');});
