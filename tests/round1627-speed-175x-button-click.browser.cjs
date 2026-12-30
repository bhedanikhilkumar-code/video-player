const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.playbackRate=1});await p.locator('#lpSpd175Btn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.playbackRate),1.75);
assert.deepEqual(errors,[]);console.log('PASS the Speed to 1.75x button works');});
