const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>{var b=document.getElementById('lpPlayStartBtn');return b?b.textContent:''}),'Play from the start');
assert.deepEqual(errors,[]);console.log('PASS the Play from the start button is on the page');});
