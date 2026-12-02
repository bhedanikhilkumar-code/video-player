const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.pause();lpVideo.currentTime=0});await p.locator('#lpPlayThreeQBtn').click();await p.waitForTimeout(250);assert.ok(await p.evaluate(()=>lpVideo.currentTime>=lpVideo.duration*3/4-0.05));
assert.deepEqual(errors,[]);console.log('PASS the Play from three quarters button works');});
