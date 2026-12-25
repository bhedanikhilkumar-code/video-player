const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{window.__cp=[];lpVideo.pause();lpVideo.currentTime=lpVideo.duration/2;Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(t);return Promise.resolve()}},configurable:true})});await p.locator('#lpCopyLeftPctBtn').click();await p.waitForTimeout(200);assert.deepEqual(await p.evaluate(()=>window.__cp),['50%']);
assert.deepEqual(errors,[]);console.log('PASS the Copy percent left button works');});
