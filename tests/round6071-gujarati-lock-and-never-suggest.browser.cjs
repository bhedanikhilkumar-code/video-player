// Round 6071 fix (w2): two Gujarati strings carried misspellings a native reader sees at once.
// The lock card said "ફક્તિ એજ ખોલી શકે જને" (should be "ફક્ત જેને ... તે જ"), and "કધાચ હમેશા છોડતાં નથી"
// for "never leave it", plus "ભૂલી જઅો" for "forget". The queue row menu said "કધાચ સુઝાવશો" for
// "never suggest". Both now use the correct words, with the same meaning as the English.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
for(const want of ['hi','gu']){
  await p.click('#langBtn');
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
  assert.equal(await p.evaluate(()=>document.documentElement.lang),want);
}
await p.evaluate(()=>{const c=document.getElementById('lockCard322');c.open=true;c.dispatchEvent(new Event('toggle'));});
await p.waitForTimeout(300);
const desc=await p.evaluate(()=>document.getElementById('lockDesc322').textContent);
assert.match(desc,/ફક્ત જેને પાસફ્રેઝ ખબર હોય તે જ ખોલી શકે/,'the lock card says who can open the file, in correct Gujarati');
assert.match(desc,/ક્યારેય છોડતાં નથી/,'and that the file and passphrase never leave the device');
assert.match(desc,/ભૂલી જાઓ/,'and "if you forget the passphrase"');
for(const bad of ['ફક્તિ','જને પાસફ્રેઝ','કધાચ','હમેશા છોડતાં','જઅો'])assert.ok(!desc.includes(bad),'the lock card no longer contains the misspelling "'+bad+'"');
const never=await p.evaluate(()=>window.T('Never suggest this video'));
assert.equal(never,'આ વીડિયો કદી સૂચવશો નહીં','the "never suggest this video" row is spelled correctly');
assert.ok(!never.includes('કધાચ'),'and no longer says કધાચ');
assert.deepEqual(errors,[]);
console.log('PASS the Gujarati lock card and the never-suggest row read correctly');});
