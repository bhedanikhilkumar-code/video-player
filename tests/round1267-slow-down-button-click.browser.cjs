const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.playbackRate=1});await p.locator('#lpSpeedDownBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.playbackRate),0.75);await p.evaluate(()=>{lpVideo.playbackRate=0.4});await p.locator('#lpSpeedDownBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.playbackRate),0.25);
assert.deepEqual(errors,[]);console.log('PASS the Slow down a little button lowers the speed down to 0.25x');});
