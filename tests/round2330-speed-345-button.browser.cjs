const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>{var b=document.getElementById('lpSpd345Btn');return b?b.textContent:''}),'Speed to 3.45x');
assert.deepEqual(errors,[]);console.log('PASS the Speed to 3.45x button is on the page');});
