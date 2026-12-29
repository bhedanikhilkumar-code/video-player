const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{window.__cp=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(t);return Promise.resolve()}},configurable:true})});await p.locator('#lpCopyBytesBtn').click();await p.waitForTimeout(200);const c=await p.evaluate(()=>window.__cp);assert.equal(c.length,1);assert.match(c[0],/^[0-9.]+ (B|KB|MB)$/);
assert.deepEqual(errors,[]);console.log('PASS the Copy file size button works');});
