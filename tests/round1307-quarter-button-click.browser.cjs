const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.pause();lpVideo.currentTime=1.5});await p.locator('#lpQuarterBtn').click();await p.waitForTimeout(300);assert.ok(await p.evaluate(()=>Math.abs(lpVideo.currentTime-lpVideo.duration/4)<0.15));
assert.deepEqual(errors,[]);console.log('PASS the Jump to a quarter button works');});
