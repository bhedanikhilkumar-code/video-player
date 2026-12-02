const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
const f=()=>p.evaluate(()=>[...document.querySelectorAll('#lpSubSizes .chip')].map(c=>c.getAttribute('aria-pressed')).join('|'));
await p.keyboard.press('Insert');await p.waitForTimeout(250);const a=await f();await p.keyboard.press('Insert');await p.waitForTimeout(250);const b2=await f();
assert.notEqual(a,b2);assert.equal(a.split('|').filter(x=>x==='true').length,1);assert.equal(b2.split('|').filter(x=>x==='true').length,1);
assert.deepEqual(errors,[]);console.log('PASS Insert cycles the subtitle sizes');});
