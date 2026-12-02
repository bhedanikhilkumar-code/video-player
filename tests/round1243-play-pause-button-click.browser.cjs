const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.pause();lpVideo.currentTime=0});await p.locator('#lpPlayPauseBtn').click();await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>lpVideo.paused),false);await p.locator('#lpPlayPauseBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.paused),true);
assert.deepEqual(errors,[]);console.log('PASS the Play or pause button switches play and pause');});
