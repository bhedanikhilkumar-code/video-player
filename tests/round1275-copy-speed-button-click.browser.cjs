const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{window.__cp=[];lpVideo.playbackRate=1.5;Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(t);return Promise.resolve()}},configurable:true})});await p.locator('#lpCopySpeedBtn').click();await p.waitForTimeout(200);assert.deepEqual(await p.evaluate(()=>window.__cp),['1.5x']);
assert.deepEqual(errors,[]);console.log('PASS the Copy playback speed button copies the speed');});
