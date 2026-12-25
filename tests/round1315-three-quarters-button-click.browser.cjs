const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.pause();lpVideo.currentTime=0.2});await p.locator('#lpThreeQBtn').click();await p.waitForTimeout(300);assert.ok(await p.evaluate(()=>Math.abs(lpVideo.currentTime-lpVideo.duration*3/4)<0.15));
assert.deepEqual(errors,[]);console.log('PASS the Jump to three quarters button works');});
