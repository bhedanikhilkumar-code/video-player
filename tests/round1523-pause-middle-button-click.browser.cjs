const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.currentTime=0.1});await p.locator('#lpPauseMidBtn').click();await p.waitForTimeout(250);assert.deepEqual(await p.evaluate(()=>[lpVideo.paused,Math.abs(lpVideo.currentTime-lpVideo.duration/2)<0.15]),[true,true]);
assert.deepEqual(errors,[]);console.log('PASS the Pause at the middle button works');});
