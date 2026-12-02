const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.muted=true;lpVideo.pause();lpVideo.currentTime=0});await p.locator('#lpUnmuteStartBtn').click();await p.waitForTimeout(300);assert.deepEqual(await p.evaluate(()=>[lpVideo.muted,lpVideo.paused]),[false,false]);
assert.deepEqual(errors,[]);console.log('PASS the Unmute and play button works');});
