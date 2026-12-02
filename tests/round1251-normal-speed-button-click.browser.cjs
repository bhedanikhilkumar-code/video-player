const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.playbackRate=2});await p.locator('#lpSpeed1Btn').click();await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>lpVideo.playbackRate),1);
assert.deepEqual(errors,[]);console.log('PASS the Normal speed button resets the speed');});
