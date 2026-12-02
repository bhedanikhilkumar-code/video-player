const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>{var b=document.getElementById('lpPlayThreeQBtn');return b?b.textContent:''}),'Play from three quarters');
assert.deepEqual(errors,[]);console.log('PASS the Play from three quarters button is on the page');});
