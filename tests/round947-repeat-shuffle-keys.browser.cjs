const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=0});
const st=id=>p.evaluate(i=>{const b=document.getElementById(i);return b.getAttribute('aria-pressed')+'|'+b.textContent},id);
for(const [key,id] of [['r','lpRepeatBtn'],['s','lpShuffleBtn']]){const dis=await p.evaluate(i=>document.getElementById(i).disabled,id);if(dis)continue;const a=await st(id);await p.keyboard.press(key);const b=await st(id);assert.notEqual(a,b,key+' changes '+id);await p.keyboard.press(key.toUpperCase());assert.notEqual(await st(id),b,key.toUpperCase()+' also advances '+id);}
assert.deepEqual(errors,[]);console.log('PASS R and S press repeat and shuffle');});
