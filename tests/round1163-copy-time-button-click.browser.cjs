const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{window.__cp=[];navigator.clipboard.writeText=function(x){window.__cp.push(x);return Promise.resolve();};lpVideo.currentTime=1.2;});await p.waitForTimeout(300);
await p.locator('#lpCopyTimeBtn').click();await p.waitForTimeout(300);
assert.deepEqual(await p.evaluate(()=>window.__cp),['0:01']);
assert.deepEqual(errors,[]);console.log('PASS the Copy current time button copies the time');});
