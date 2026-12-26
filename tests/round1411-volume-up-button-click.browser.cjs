const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.muted=false;lpVideo.volume=0.5});await p.locator('#lpVolUpBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.volume),0.6);await p.evaluate(()=>{lpVideo.volume=0.95});await p.locator('#lpVolUpBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.volume),1);
assert.deepEqual(errors,[]);console.log('PASS the Volume up a little button works');});
