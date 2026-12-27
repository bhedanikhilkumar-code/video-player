const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{window.__cp=[];lpVideo.pause();lpVideo.currentTime=0.3;Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(t);return Promise.resolve()}},configurable:true})});await p.locator('#lpCopyReadyBtn').click();await p.waitForTimeout(200);const r=await p.evaluate(()=>window.__cp);assert.equal(r.length,1);assert.match(r[0],/^(Metadata|Current frame|Next frame|Enough to play)$/);
assert.deepEqual(errors,[]);console.log('PASS the Copy ready state button works');});
