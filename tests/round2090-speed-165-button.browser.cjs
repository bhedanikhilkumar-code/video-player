const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>{var b=document.getElementById('lpSpd165Btn');return b?b.textContent:''}),'Speed to 1.65x');
assert.deepEqual(errors,[]);console.log('PASS the Speed to 1.65x button is on the page');});
