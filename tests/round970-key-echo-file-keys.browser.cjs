const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const want={';':0,"'":1,'!':2,'#':3};
for(const k of Object.keys(want)){await p.keyboard.press(k);await p.waitForTimeout(250);
 const idx=await p.evaluate(()=>[...document.querySelectorAll('#scBox #sc32 b')].map(b=>b.classList.contains('key-echo')));
 assert.equal(idx[want[k]],true,k+' '+JSON.stringify(idx));await p.waitForTimeout(750);}
assert.deepEqual(errors,[]);console.log('PASS file-player keys light their key caps');});
