const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
for(const [k,i] of [['%',0],['^',1],['&',2]]){await p.keyboard.press(k);await p.waitForTimeout(250);
 const on=await p.evaluate(()=>[...document.querySelectorAll('#scBox #sc36 b')].map(b=>b.classList.contains('key-echo')));
 assert.equal(on[i],true,k+JSON.stringify(on));await p.waitForTimeout(750);}
assert.deepEqual(errors,[]);console.log('PASS sort keys light their key caps');});
