const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.playbackRate=1;lpVideo.pause();lpVideo.currentTime=1.5});await p.locator('#lpFastStartBtn').click();await p.waitForTimeout(300);assert.deepEqual(await p.evaluate(()=>[lpVideo.playbackRate,lpVideo.currentTime<1.2]),[1.5,true]);
assert.deepEqual(errors,[]);console.log('PASS the Fast replay from start button works');});
