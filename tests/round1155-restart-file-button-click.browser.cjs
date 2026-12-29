const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.currentTime=1;});await p.waitForTimeout(300);
assert.ok(await p.evaluate(()=>lpVideo.currentTime)>0.8);
await p.locator('#lpRestartBtn').click();await p.waitForTimeout(300);
assert.ok(await p.evaluate(()=>lpVideo.currentTime)<0.5);
assert.deepEqual(errors,[]);console.log('PASS the Restart file button jumps back to the start');});
