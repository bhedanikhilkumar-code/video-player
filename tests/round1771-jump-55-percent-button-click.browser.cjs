const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.currentTime=0});await p.locator('#lpJump55Btn').click();await p.waitForTimeout(300);assert.ok(await p.evaluate(()=>Math.abs(lpVideo.currentTime-lpVideo.duration*0.55)<0.55));
assert.deepEqual(errors,[]);console.log('PASS the Jump to 55 percent button works');});
