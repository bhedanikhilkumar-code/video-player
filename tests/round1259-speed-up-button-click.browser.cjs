const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.playbackRate=1});await p.locator('#lpSpeedUpBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.playbackRate),1.25);await p.evaluate(()=>{lpVideo.playbackRate=3.9});await p.locator('#lpSpeedUpBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.playbackRate),4);
assert.deepEqual(errors,[]);console.log('PASS the Speed up a little button raises the speed up to 4x');});
