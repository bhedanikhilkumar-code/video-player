const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{lpVideo.muted=true;lpVideo.volume=0.3});await p.locator('#lpVol100Btn').click();await p.waitForTimeout(200);assert.deepEqual(await p.evaluate(()=>[lpVideo.volume,lpVideo.muted]),[1,false]);
assert.deepEqual(errors,[]);console.log('PASS the Volume to full button works');});
