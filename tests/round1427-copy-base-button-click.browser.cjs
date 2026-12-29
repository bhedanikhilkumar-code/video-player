const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{window.__cp=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(t);return Promise.resolve()}},configurable:true})});await p.locator('#lpCopyBaseBtn').click();await p.waitForTimeout(200);assert.deepEqual(await p.evaluate(()=>window.__cp),['owned-sqrt-fade-stereo']);
assert.deepEqual(errors,[]);console.log('PASS the Copy name without extension button works');});
