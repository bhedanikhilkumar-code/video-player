// Round 6102 fix (w2): Private viewing says it does not record what you watch, and it skipped every
// link video - but a file opened from this device still landed in the Recommended shelf's history
// (vp-lphist.v1), which is the list of what you played here. A private session leaves no row there now.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const hist=()=>p.evaluate(()=>localStorage.getItem('vp-lphist.v1'));
const setPrivate=async on=>{ await p.evaluate(v=>{const b=document.getElementById('privChk'); if(b&&b.checked!==v) b.click();},on); await p.waitForTimeout(250); };
await setPrivate(true);
assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('vp-private')),true,'private viewing is on');
await p.setInputFiles('#lpFile','/tmp/fix6099.mp4'); await p.waitForTimeout(1900);
assert.equal(await hist(),null,'a private session leaves no row in the file history');
await setPrivate(false);
assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('vp-private')),false);
await p.setInputFiles('#lpFile','/tmp/fix6102.mp4'); await p.waitForTimeout(1900);
const after=await hist();
assert.ok(after && after.indexOf('fix6102.mp4')>=0,'with private viewing off the history still records the file: '+after);
assert.deepEqual(errors,[]);
console.log('PASS private viewing leaves no file history, and the history still works when it is off');});
