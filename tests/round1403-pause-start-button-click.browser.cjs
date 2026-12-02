const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.currentTime=1.5});await p.locator('#lpPauseStartBtn').click();await p.waitForTimeout(300);assert.deepEqual(await p.evaluate(()=>[lpVideo.paused,lpVideo.currentTime<0.1]),[true,true]);
assert.deepEqual(errors,[]);console.log('PASS the Stop and go to start button works');});
