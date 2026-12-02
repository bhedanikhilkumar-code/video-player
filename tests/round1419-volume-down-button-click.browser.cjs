const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.muted=false;lpVideo.volume=0.5});await p.locator('#lpVolDownBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.volume),0.4);await p.evaluate(()=>{lpVideo.volume=0.05});await p.locator('#lpVolDownBtn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.volume),0);
assert.deepEqual(errors,[]);console.log('PASS the Volume down a little button works');});
