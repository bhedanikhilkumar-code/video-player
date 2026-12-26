const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.pause();lpVideo.currentTime=0.3});await p.locator('#lpFwd10Btn').click();await p.waitForTimeout(300);assert.ok(await p.evaluate(()=>lpVideo.currentTime>=lpVideo.duration-0.3));
assert.deepEqual(errors,[]);console.log('PASS the Forward 10 seconds button stops at the end');});
