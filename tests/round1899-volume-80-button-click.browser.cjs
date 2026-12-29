const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.muted=true;lpVideo.volume=1});await p.locator('#lpVol80Btn').click();await p.waitForTimeout(200);assert.deepEqual(await p.evaluate(()=>[lpVideo.volume,lpVideo.muted]),[0.8,false]);
assert.deepEqual(errors,[]);console.log('PASS the Volume to 80 percent button works');});
